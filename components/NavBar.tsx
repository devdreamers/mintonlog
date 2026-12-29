import { displayName } from '@/lib/displayName'
import { currentUser } from '@/lib/currentUser'
import NavBarClient from './NavBarClient'

export default async function NavBar() {
  const user = await currentUser()

  return <NavBarClient canTransfer={user?.app_metadata?.data_transfer === true} providers={user?.identities?.map(identity => identity.provider)}
    accountId={user?.id} name={user ? displayName(user) : null} />
}
