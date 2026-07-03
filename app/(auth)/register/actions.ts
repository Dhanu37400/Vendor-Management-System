'use server'

import { prisma } from '@/lib/db'
import { registerSchema } from '@/lib/validations'
import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function registerUser(formData: FormData) {
  const validatedFields = registerSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  })

  if (!validatedFields.success) {
    const errors = encodeURIComponent(JSON.stringify(validatedFields.error.flatten().fieldErrors))
    redirect(`/register?errors=${errors}`)
  }

  const { name, email, password } = validatedFields.data

  const existingUser = await prisma.user.findUnique({
    where: { email }
  })

  if (existingUser) {
    const errors = encodeURIComponent(JSON.stringify({ email: ['Email already registered'] }))
    redirect(`/register?errors=${errors}`)
  }

  const hashedPassword = await bcrypt.hash(password, 10)

  await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'VENDOR',
    }
  })

  revalidatePath('/login')
  redirect('/login')
}
