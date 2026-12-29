import { displayName } from '@/lib/displayName'
import { createClient } from '@/lib/supabase/server'
import NavBarClient from './NavBarClient'

export default async function NavBar() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return <NavBarClient providers={user?.identities?.map(identity => identity.provider)}
    accountId={user?.id} name={user ? displayName(user) : null} />
}
