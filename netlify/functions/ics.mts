// Netlify Function: /api/ics (Fristen als Kalenderdatei)
import { handleIcs } from '../../server/ics-core'

export default (request: Request) => handleIcs(request)

export const config = { path: '/api/ics' }
