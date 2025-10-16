import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const businessId = params.id;
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8888';
    
    const response = await fetch(`${backendUrl}/notifications/business/${businessId}/subscriptions`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('Failed to get business subscriptions:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Failed to get business subscriptions',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const businessId = params.id;
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8888';
    
    const response = await fetch(`${backendUrl}/notifications/business/${businessId}/subscriptions`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const data = await response.json();
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('Failed to clear business subscriptions:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Failed to clear business subscriptions',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}