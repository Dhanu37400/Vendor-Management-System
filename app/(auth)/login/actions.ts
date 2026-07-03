'use server'

import { signIn } from '@/lib/auth/auth'
import { loginSchema } from '@/lib/validations'
import { AuthError } from 'next-auth'

export async function loginUser(prevState: unknown, formData: FormData) {
  const validatedFields = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    }
  }

  const { email, password } = validatedFields.data

  try {
    await signIn('credentials', {
      email,
      password,
      redirectTo: '/dashboard',
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        errors: { email: ['Invalid email or password'] }
      }
    }
    throw error
  }
}