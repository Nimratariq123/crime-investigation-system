// ============================================
// REPORTS PAGE
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) document.getElementById('userRole').textContent = user.role

window.handleLogout = function() { logout() }

// ============================================
// LOAD ALL REPORT DATA
// ============================================
async function loadReports() {
    await Promise.all([
        loadTopStats(),
        loadCrimeTypeChart(),
        loadStatusChart(),
        loadInvestigatorPerformance(),
        loadEvidenceConditionChart(),
        loadTopWitnesses(),
        loadCaseReportsLog()
    ])
}

// ============================================
// TOP STATS
// ============================================
async function loadTopStats() {
    try {
        const [
            { count: total },
            { count: closed },
            { count: evidence },
            { count: arrests }
        ] = await Promise.all([
            supabase.from('crime_case').select('*', { count:'exact', head:true }),
            supabase.from('crime_case').select('*', { count:'exact', head:true }).eq('case_status','Closed'),
            supabase.from('evidence').select('*', { count:'exact', head:true }),
            supabase.from('arrest').select('*', { count:'exact', head:true })
        ])

        document.getElementById('rTotalCases').textContent   = total    || 0
        document.getElementById('rTotalEvidence').textContent = evidence || 0
        document.getElementById('rTotalArrests').textContent  = arrests  || 0

        const rate = total ? Math.round((closed / total) * 100) : 0
        document.getElementById('rSolvedRate').textContent = rate + '%'

    } catch (err) {
        console.error('Error loading stats:', err)
    }
}

// ============================================
// CRIME TYPE CHART (CSS bars)
// ============================================
async function loadCrimeTypeChart() {
    try {
        const { data, error } = await supabase
            .from('crime_case')
            .select('crime_type, case_status')

        if (error) throw error

        // Count by crime type
        const counts = {}
        data?.forEach(c => {
            counts[c.crime_type] = (counts[c.crime_type] || 0) + 1
        })

        const sorted  = Object.entries(counts).sort((a,b) => b[1] - a[1])
        const maxCount = sorted[0]?.[1] || 1

        const colors = [
            '#e94560','#3b82f6','#10b981','#f59e0b',
            '#a78bfa','#06b6d4','#f97316','#ec4899'
        ]

        const html = sorted.map(([type, count], i) => `
            <div style="margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;
                            margin-bottom:5px;">
                    <span style="font-size:13px;color:var(--text-secondary);">
                        ${type}
                    </span>
                    <span style="font-size:13px;font-weight:700;color:white;">
                        ${count}
                    </span>
                </div>
                <div style="height:8px;background:var(--card-border);
                            border-radius:4px;overflow:hidden;">
                    <div style="
                        width:${(count/maxCount)*100}%;
                        height:100%;
                        background:${colors[i % colors.length]};
                        border-radius:4px;
                        transition:width 0.8s ease;
                    "></div>
                </div>
            </div>`).join('')

        document.getElementById('crimeTypeChart').innerHTML =
            html || '<p style="color:var(--text-muted)">No data</p>'

    } catch (err) {
        console.error('Error loading crime type chart:', err)
    }
}

// ============================================
// STATUS CHART (visual cards)
// ============================================
async function loadStatusChart() {
    try {
        const { data, error } = await supabase
            .from('crime_case')
            .select('case_status')

        if (error) throw error

        const counts = { Open: 0, Active: 0, Closed: 0 }
        data?.forEach(c => {
            if (counts[c.case_status] !== undefined) {
                counts[c.case_status]++
            }
        })

        const total = data?.length || 1

        const statusConfig = [
            { key:'Open',   color:'#ef4444', icon:'fa-circle-xmark',  label:'Open'   },
            { key:'Active', color:'#f59e0b', icon:'fa-circle-dot',    label:'Active' },
            { key:'Closed', color:'#10b981', icon:'fa-circle-check',  label:'Closed' },
        ]

        const html = statusConfig.map(s => {
            const pct = Math.round((counts[s.key] / total) * 100)
            return `
            <div style="display:flex;align-items:center;gap:15px;
                        margin-bottom:18px;padding:12px;
                        background:var(--secondary);border-radius:10px;">
                <div style="width:48px;height:48px;border-radius:12px;
                            background:${s.color}22;display:flex;
                            align-items:center;justify-content:center;
                            flex-shrink:0;">
                    <i class="fas ${s.icon}" style="color:${s.color};font-size:20px;"></i>
                </div>
                <div style="flex:1;">
                    <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
                        <span style="font-size:13px;color:var(--text-secondary);">
                            ${s.label}
                        </span>
                        <span style="font-size:14px;font-weight:700;color:white;">
                            ${counts[s.key]}
                            <span style="font-size:11px;color:var(--text-muted);">
                                (${pct}%)
                            </span>
                        </span>
                    </div>
                    <div style="height:6px;background:var(--card-border);
                                border-radius:3px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;
                                    background:${s.color};border-radius:3px;"></div>
                    </div>
                </div>
            </div>`
        }).join('')

        document.getElementById('statusChart').innerHTML = html

    } catch (err) {
        console.error('Error loading status chart:', err)
    }
}

// ============================================
// INVESTIGATOR PERFORMANCE
// ============================================
async function loadInvestigatorPerformance() {
    try {
        const { data, error } = await supabase
            .from('investigator')
            .select(`
                full_name,
                rank,
                department ( dept_name ),
                crime_case ( case_status )
            `)
            .order('full_name')

        if (error) throw error

        const tbody = document.getElementById('investigatorReport')

        if (!data || data.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="7">
                    <div class="empty-state">
                        <i class="fas fa-user-tie"></i>
                        <p>No data</p>
                    </div>
                </td></tr>`
            return
        }

        tbody.innerHTML = data.map(inv => {
            const total  = inv.crime_case?.length || 0
            const closed = inv.crime_case?.filter(c => c.case_status === 'Closed').length || 0
            const active = inv.crime_case?.filter(
                c => c.case_status === 'Open' || c.case_status === 'Active'
            ).length || 0
            const rate = total ? Math.round((closed / total) * 100) : 0

            return `
            <tr>
                <td style="color:white;font-weight:600;">${inv.full_name}</td>
                <td>${getRankBadge(inv.rank)}</td>
                <td>${inv.department?.dept_name || '—'}</td>
                <td style="color:white;font-weight:700;">${total}</td>
                <td><span class="badge badge-success">${closed}</span></td>
                <td><span class="badge badge-warning">${active}</span></td>
                <td>
                    <div style="display:flex;align-items:center;gap:8px;">
                        <div style="flex:1;height:6px;background:var(--card-border);
                                    border-radius:3px;overflow:hidden;min-width:60px;">
                            <div style="width:${rate}%;height:100%;
                                        background:${rate>=70?'#10b981':rate>=40?'#f59e0b':'#ef4444'};
                                        border-radius:3px;"></div>
                        </div>
                        <span style="font-size:12px;font-weight:700;
                                     color:${rate>=70?'#10b981':rate>=40?'#f59e0b':'#ef4444'};">
                            ${rate}%
                        </span>
                    </div>
                </td>
            </tr>`
        }).join('')

    } catch (err) {
        console.error('Error loading investigator performance:', err)
    }
}

// ============================================
// EVIDENCE CONDITION CHART
// ============================================
async function loadEvidenceConditionChart() {
    try {
        const { data, error } = await supabase
            .from('evidence')
            .select('storage_condition')

        if (error) throw error

        const counts = {}
        data?.forEach(e => {
            const c = e.storage_condition || 'Unknown'
            counts[c] = (counts[c] || 0) + 1
        })

        const total = data?.length || 1
        const config = {
            'Good': { color:'#10b981', icon:'fa-circle-check' },
            'Fair': { color:'#f59e0b', icon:'fa-circle-dot'   },
            'Poor': { color:'#ef4444', icon:'fa-circle-xmark' },
        }

        const html = Object.entries(counts).map(([cond, count]) => {
            const cfg = config[cond] || { color:'#3b82f6', icon:'fa-circle' }
            const pct = Math.round((count / total) * 100)
            return `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:15px;">
                <i class="fas ${cfg.icon}" style="color:${cfg.color};font-size:18px;"></i>
                <div style="flex:1;">
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                        <span style="font-size:13px;color:var(--text-secondary);">${cond}</span>
                        <span style="font-size:13px;font-weight:700;color:white;">
                            ${count} (${pct}%)
                        </span>
                    </div>
                    <div style="height:8px;background:var(--card-border);
                                border-radius:4px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;
                                    background:${cfg.color};border-radius:4px;"></div>
                    </div>
                </div>
            </div>`
        }).join('')

        document.getElementById('evidenceConditionChart').innerHTML =
            html || '<p style="color:var(--text-muted)">No data</p>'

    } catch (err) {
        console.error('Error loading evidence chart:', err)
    }
}

// ============================================
// TOP WITNESSES
// ============================================
async function loadTopWitnesses() {
    try {
        const { data, error } = await supabase
            .from('witness')
            .select(`
                name,
                credibility_score,
                witness_case ( case_id )
            `)
            .order('credibility_score', { ascending: false })
            .limit(8)

        if (error) throw error

        const tbody = document.getElementById('topWitnessesReport')

        tbody.innerHTML = data?.map(w => `
            <tr>
                <td style="color:white;font-weight:600;">${w.name}</td>
                <td>${getCredibilityBadge(w.credibility_score)}</td>
                <td>
                    <span class="badge badge-info">
                        ${w.witness_case?.length || 0} case(s)
                    </span>
                </td>
            </tr>`).join('') ||
            `<tr><td colspan="3" class="empty-state">
                <i class="fas fa-eye"></i><p>No data</p>
            </td></tr>`

    } catch (err) {
        console.error('Error loading witnesses report:', err)
    }
}

// ============================================
// CASE REPORTS LOG
// ============================================
async function loadCaseReportsLog() {
    try {
        const { data, error } = await supabase
            .from('case_report')
            .select(`
                report_number,
                case_id,
                description,
                submitted_by,
                timestamp,
                crime_case ( crime_type )
            `)
            .order('timestamp', { ascending: false })
            .limit(20)

        if (error) throw error

        const tbody = document.getElementById('caseReportsLog')

        tbody.innerHTML = data?.map(r => `
            <tr>
                <td>
                    <span class="badge badge-info">#${r.report_number}</span>
                </td>
                <td>#${r.case_id}</td>
                <td>${r.crime_case?.crime_type || '—'}</td>
                <td>${truncate(r.description, 50)}</td>
                <td>${r.submitted_by || '—'}</td>
                <td style="color:var(--text-muted);font-size:12px;">
                    ${formatDateTime(r.timestamp)}
                </td>
            </tr>`).join('') ||
            `<tr><td colspan="6">
                <div class="empty-state">
                    <i class="fas fa-file-lines"></i>
                    <p>No reports found</p>
                </div>
            </td></tr>`

    } catch (err) {
        console.error('Error loading case reports:', err)
    }
}

// ============================================
// HELPERS
// ============================================
function getRankBadge(rank) {
    const map = {
        'Lead Detective':   'badge-danger',
        'Senior Detective': 'badge-warning',
        'Detective':        'badge-info',
        'Sergeant':         'badge-success',
        'Inspector':        'badge-purple',
    }
    return `<span class="badge ${map[rank] || 'badge-info'}">${rank || '—'}</span>`
}

function getCredibilityBadge(score) {
    if (!score && score !== 0) return '<span class="badge badge-info">—</span>'
    const stars = '★'.repeat(Math.round(score / 2))
    if (score >= 8) return `<span class="badge badge-success">${stars} ${score}/10</span>`
    if (score >= 5) return `<span class="badge badge-warning">${stars} ${score}/10</span>`
    return `<span class="badge badge-danger">${stars} ${score}/10</span>`
}

function formatDateTime(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('en-US', {
        year:'numeric', month:'short', day:'numeric',
        hour:'2-digit', minute:'2-digit'
    })
}

function truncate(str, len) {
    if (!str) return '—'
    return str.length > len ? str.substring(0, len) + '…' : str
}

// ============================================
// INIT
// ============================================
loadReports()