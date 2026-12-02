// A read-only snapshot adapter for the GitHub Pages build.
export function installStaticApi() {
  const realFetch = window.fetch.bind(window)
  const snapshot = realFetch(`${import.meta.env.BASE_URL}data/snapshot.json`).then(r => {
    if (!r.ok) throw new Error('Не удалось загрузить снимок данных')
    return r.json()
  })
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  window.fetch = async (input, init = {}) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const u = new URL(raw, location.href)
    if (!u.pathname.startsWith('/api/')) return realFetch(input, init)
    if ((init.method || 'GET').toUpperCase() !== 'GET') return json({ error: 'Действие недоступно в статической демонстрации' }, 501)
    const data = await snapshot
    const path = u.pathname.slice(5)
    if (path === 'config') return json({ public_url: '', yandex_client_id: '', dev_auth_bypass: false, poll_timeout_ms: 10000 })
    if (path === 'stats') return json(data.stats)
    if (path === 'regrade-status') return json({enabled:false,interval_seconds:0,next_run_at:null,running:false,started_at:null,last_finished_at:null,total:0,done:0})
    if (path === 'ranking') {
      let rows = [...data.ranking.entries]
      const lang = u.searchParams.get('filter'), topic = u.searchParams.get('topic')?.toLowerCase()
      if (lang) rows = rows.filter(e => e.language?.name === lang)
      const sizeFilter=u.searchParams.get('size'), ci=u.searchParams.get('ci'), security=u.searchParams.get('security')
      if(sizeFilter) rows=rows.filter(e => e.loc != null && (sizeFilter === 'small' ? e.loc < 2000 : sizeFilter === 'large' ? e.loc >= 20000 : e.loc >= 2000 && e.loc < 20000))
      if(ci !== null) rows=rows.filter(e => e.has_ci != null && e.has_ci === (ci === 'true'))
      if(security !== null) rows=rows.filter(e => e.has_security_policy != null && e.has_security_policy === (security === 'true'))
      if (topic) rows = rows.filter(e => (e.name + ' ' + e.web_url).toLowerCase().includes(topic))
      if (u.searchParams.get('hide_low_confidence') === 'true') rows = rows.filter(e => !e.low_confidence)
      const sort = u.searchParams.get('sortby')
      if (sort === 'likes') rows.sort((a,b) => (b.likes || 0) - (a.likes || 0))
      if (sort === 'last_activity') rows.sort((a,b) => (b.last_activity_at || '').localeCompare(a.last_activity_at || ''))
      const page = Math.max(1, Number(u.searchParams.get('page')) || 1), size = Math.max(1, Number(u.searchParams.get('page_size')) || 20)
      return json({...data.ranking,entries:rows.slice((page-1)*size,page*size),total_count:rows.length,page,page_size:size})
    }
    if (path.startsWith('search/')) {
      const q = (u.searchParams.get('q') || '').toLowerCase(), org = u.searchParams.get('org') || ''
      const repos = data.ranking.entries.map(e => {
        const parts = new URL(e.web_url).pathname.split('/').filter(Boolean)
        return {sourcecraft_uuid:e.sourcecraft_uuid,org_slug:parts[0],repo_slug:parts[1],description:'',web_url:e.web_url,language:e.language,likes:e.likes,last_activity_at:e.last_activity_at,public_score:e.public_score}
      }).filter(e => (!org || e.org_slug === org) && (!q || (e.org_slug+'/'+e.repo_slug).toLowerCase().includes(q)))
      const orgs = [...new Set(repos.map(e => e.org_slug))].map(slug => ({slug,repo_count:repos.filter(e => e.org_slug === slug).length}))
      if (path === 'search/suggest') return json({repos:repos.slice(0,3),orgs:orgs.slice(0,1)})
      if (path === 'search/repos') return json({repos,total_count:repos.length,page:1,page_size:20})
      return json({orgs,total_count:orgs.length,page:1,page_size:20})
    }
    const [kind, ...pieces] = path.split('/')
    const repo = data.repos[pieces.map(decodeURIComponent).join('/')]
    if (repo && kind === 'score') return json(repo.score)
    if (repo && kind === 'history') return json({status:'FINISHED',points:(repo.history || []).map(h => ({...h,categories:Object.entries(h.categories || {}).map(([id,c]) => ({id,score:c.score,no_data:c.no_data}))}))})
    if (repo && kind === 'position') return json(repo.position || {status:'NO_DATA'})
    if (repo && kind === 'grading') return json(repo.grading)
    if (repo && kind === 'recommendations') return json({status:'NO_DATA'})
    if (repo && kind === 'analytics') return json({status:repo.analytics ? 'FINISHED' : 'NO_DATA',analytics:repo.analytics})
    return json({error:'Данные отсутствуют в статическом снимке'},404)
  }
}
