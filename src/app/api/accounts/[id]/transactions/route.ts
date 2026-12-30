import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getAccountStatement } from '@/lib/db/queries';
import { requireAuth } from '@/lib/auth-helper';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const accountId = Number(id);

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid account ID' },
        { status: 400 }
      );
    }

    const statement = await getAccountStatement(accountId, user!.id);
    if (!statement) {
      return NextResponse.json(
        { success: false, error: 'Account not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: statement,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
