import { readSiweProof } from '../../utils/id-token'

export default defineEventHandler(async (event) => {
  const [config, session] = await Promise.all([
    getOIDCConfiguration(event),
    getUserSession(event),
  ])

  const subject = session.data.user?.sub
  if (!session.data.accessToken || !subject) {
    throw createError({ statusCode: 401, message: 'Not authenticated' })
  }

  const userinfo = await $fetch<{
    sub: string
    siwe_message?: string
    siwe_signature?: string
  }>(config.userinfo_endpoint, {
    headers: {
      Authorization: `Bearer ${session.data.accessToken}`,
    },
  })

  let proof: ReturnType<typeof readSiweProof>
  try {
    proof = readSiweProof(userinfo, subject)
  } catch {
    throw createError({ statusCode: 403, message: 'Invalid OIDC UserInfo' })
  }
  if (!proof) {
    throw createError({ statusCode: 404, message: 'No SIWE proof available' })
  }

  return proof
})
