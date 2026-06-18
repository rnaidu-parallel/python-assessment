import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'
import { ApiError, apiClient, authToken } from '@/api/client'

/** Adapter that echoes the (post-interceptor) request config back as `data`. */
const echoAdapter: AxiosAdapter = async (config) => ({
  data: config,
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
})

/** Adapter that rejects with an AxiosError carrying an HTTP response. */
function failingAdapter(status: number, data: unknown): AxiosAdapter {
  return async (config) => {
    throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, {
      status,
      statusText: '',
      headers: {},
      config,
      data,
    })
  }
}

beforeEach(() => {
  authToken.clear()
})

afterEach(() => {
  authToken.clear()
})

describe('request interceptor', () => {
  it('attaches a Bearer token when one is stored', async () => {
    apiClient.defaults.adapter = echoAdapter
    authToken.set('abc123')

    const res = await apiClient.get('/projects/')

    expect(res.data.headers.get('Authorization')).toBe('Bearer abc123')
  })

  it('sends no Authorization header when no token is stored', async () => {
    apiClient.defaults.adapter = echoAdapter

    const res = await apiClient.get('/projects/')

    expect(res.data.headers.get('Authorization')).toBeFalsy()
  })
})

describe('response interceptor error normalization', () => {
  it('maps an HTTP error to a typed ApiError with the DRF detail message', async () => {
    apiClient.defaults.adapter = failingAdapter(400, { detail: 'Invalid request.' })

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Invalid request.',
    })
  })

  it('extracts the first message from DRF field errors', async () => {
    apiClient.defaults.adapter = failingAdapter(400, { name: ['This field is too long.'] })

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      message: 'This field is too long.',
    })
  })

  it('clears the stored token on 401', async () => {
    authToken.set('expired-token')
    apiClient.defaults.adapter = failingAdapter(401, { detail: 'Unauthorized' })

    await expect(apiClient.get('/x')).rejects.toBeInstanceOf(ApiError)
    expect(authToken.get()).toBeNull()
  })

  it('falls back to a generic message on 5xx', async () => {
    apiClient.defaults.adapter = failingAdapter(500, '<html>oops</html>')

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      status: 500,
      message: 'Something went wrong on the server.',
    })
  })

  it('represents a network failure as status 0', async () => {
    apiClient.defaults.adapter = async (config) => {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    }

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      status: 0,
      message: 'Network error — is the API reachable?',
    })
  })

  it('reports a timeout distinctly', async () => {
    apiClient.defaults.adapter = async (config) => {
      throw new AxiosError('timeout', 'ECONNABORTED', config)
    }

    await expect(apiClient.get('/x')).rejects.toMatchObject({
      status: 0,
      message: 'The request timed out.',
    })
  })
})
