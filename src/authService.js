
import { supabase } from './supabaseClient'

// Admin Login
export async function adminLogin(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  })

  if (error) throw error

  return data.user
}

// Check Admin Role
export async function checkAdmin() {
  const { data: { user }, error: authError } =
    await supabase.auth.getUser()

  if (authError) throw authError
  if (!user) return false

  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error) throw error

  return data?.role === 'admin'
}

// Admin Logout
export async function adminLogout() {
  const { error } = await supabase.auth.signOut()

  if (error) throw error
}
