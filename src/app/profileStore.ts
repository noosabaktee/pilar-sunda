import { create } from 'zustand'
import { freshProfile, LocalPlayerRepository, type Operation, type ProfileView } from '../repositories/profile'

export const repository = new LocalPlayerRepository(() => window.localStorage)
export const useProfile = create<ProfileView>(() => ({ profile: freshProfile(), durable: true, warning: '', pending: false }))
function apply(view: ProfileView) {
  useProfile.setState({ profile: view.profile, warning: view.warning, pending: view.pending, durable: view.durable })
}
export async function refreshProfile() { apply(await repository.load()) }
export async function commit<T>(operation: Promise<Operation<T>>) {
  const result = await operation
  apply(result)
  return result
}
