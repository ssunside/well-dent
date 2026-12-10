import { ResetPasswordScreen } from '@/components/auth/ResetPasswordScreen'

export const dynamic = 'force-dynamic'

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  return <ResetPasswordScreen token={params.token ?? ''} />
}
