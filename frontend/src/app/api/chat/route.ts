import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const { message, projectId, history, top_k, temperature, system_prompt } = await request.json();

    if (!message || !projectId) {
      return NextResponse.json(
        { error: 'Message and projectId are required' },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const token = cookieStore.get('access_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Call the backend chat API
    const chatResponse = await fetch('http://localhost:8000/api/v1/chat/query', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        message: message,
        project_id: projectId,
        history: history || [],
        top_k: top_k,
        temperature: temperature,
        system_prompt: system_prompt
      })
    });

    if (!chatResponse.ok) {
      const errorText = await chatResponse.text();
      throw new Error(`Failed to retrieve chat response from backend: ${errorText}`);
    }

    const chatData = await chatResponse.json();

    // Return the generated response along with citations
    return NextResponse.json({
      role: 'assistant',
      content: chatData.answer,
      citations: chatData.sources || []
    });

  } catch (error: any) {
    console.error('Chat API Error:', error);
    return NextResponse.json(
      { error: error.message || 'An error occurred while processing your request' },
      { status: 500 }
    );
  }
}
