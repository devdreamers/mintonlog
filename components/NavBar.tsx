import { displayName } from '@/lib/displayName'
import { currentUser } from '@/lib/currentUser'
import NavBarClient from './NavBarClient'

export default async function NavBar() {
  const user = await currentUser()

  return <NavBarClient accountId={user?.id} name={user ? displayName(user) : null} />
}
