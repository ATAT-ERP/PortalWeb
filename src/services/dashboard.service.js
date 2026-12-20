import { api } from './api'

function path(section, companyId) {
  return `/dashboard/${section}/${companyId ? `?company_id=${encodeURIComponent(companyId)}` : ''}`
}

export const getDashboardSummary = (companyId) => api.get(path('summary', companyId), { auth: true })
export const getDashboardAnalytics = (companyId) => api.get(path('analytics', companyId), { auth: true })
