// ============================================
// EVIDENCE PAGE
// Crime Investigation Tracking System
// ============================================

import { supabase }          from './supabase.js'
import { checkAuth, logout } from './auth.js'

const user = checkAuth()
if (user) document.getElementById('userRole').textContent = user.role

window.handleLogout = function() { logout() }

let allEvidence = []

// ============================================
// LOAD EVIDENCE
// ============================================
async function loadEvidence() {
    try {
        const { data, error } = await supabase
            .from('evidence')
            .select(`
                *,
                crime_case  ( case_id, crime_type, case_status ),
                crime_scene ( scene_id, location_type, street_address ),
                forensic_tag ( tag_name )
            `)
            .order('collection_timestamp', { ascending: false })

        if (error) throw error

        allEvidence = data || []
        document.getElementById('totalCount').textContent = allEvidence.length
        renderEvidence(allEvidence)

    } catch (err) {
        console.error('Error loading evidence:', err)
        showTableError('evidenceTable', 8)
    }
}

// ============================================
// RENDER TABLE
// ============================================
function renderEvidence(items) {
    const tbody = document.getElementById('evidenceTable')

    if (!items || items.length === 0) {
        tbody.innerHTML = `
            <tr><td colspan="8">
                <div class="empty-state">
                    <i class="fas fa-magnifying-glass"></i>
                    <p>No evidence found</p>
                </div>
            </td></tr>`
        return
    }

    tbody.innerHTML = items.map(e => {
        const tags = e.forensic_tag?.length
            ? e.forensic_tag.map(t =>
                `<span class="badge badge-purple"
                    style="margin:2px;font-size:10px;">${t.tag_name}</span>`
              ).join('')
            : '—'

        return `
        <tr>
            <td>#${e.evidence_id}</td>
            <td>${e.item_type}</td>
            <td>${e.crime_case
                ? `<span style="color:white;">#${e.crime_case.case_id}</span>
                   ${e.crime_case.crime_type}`
                : '—'}</td>
            <td>${e.crime_scene?.location_type || '—'}</td>
            <td>${getConditionBadge(e.storage_condition)}</td>
            <td>${formatDateTime(e.collection_timestamp)}</td>
            <td>${tags}</td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button class="btn btn-secondary btn-sm"
                        onclick="viewEvidence(${e.evidence_id})">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn btn-danger btn-sm"
                        onclick="deleteEvidence(${e.evidence_id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>`
    }).join('')
}

// ============================================
// FILTER
// ============================================
window.filterEvidence = function(condition, btn) {
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'))
    btn.classList.add('active')
    if (condition === 'all') {
        renderEvidence(allEvidence)
    } else {
        renderEvidence(allEvidence.filter(e => e.storage_condition === condition))
    }
}

// ============================================
// SEARCH
// ============================================
window.searchEvidence = function() {
    const q = document.getElementById('searchInput').value.toLowerCase()
    renderEvidence(allEvidence.filter(e =>
        e.item_type.toLowerCase().includes(q) ||
        (e.description && e.description.toLowerCase().includes(q)) ||
        (e.crime_case?.crime_type && e.crime_case.crime_type.toLowerCase().includes(q)) ||
        e.forensic_tag?.some(t => t.tag_name.toLowerCase().includes(q))
    ))
}

// ============================================
// VIEW EVIDENCE
// ============================================
window.viewEvidence = async function(id) {
    try {
        const { data: e, error } = await supabase
            .from('evidence')
            .select(`
                *,
                crime_case  ( case_id, crime_type, case_status ),
                crime_scene ( scene_id, location_type, street_address, city ),
                forensic_tag ( tag_name )
            `)
            .eq('evidence_id', id)
            .single()

        if (error) throw error

        const tags = e.forensic_tag?.length
            ? e.forensic_tag.map(t =>
                `<span class="badge badge-purple" style="margin:2px;">${t.tag_name}</span>`
              ).join('')
            : '—'

        document.getElementById('viewModalBody').innerHTML = `
            <div class="detail-grid">
                <div class="detail-item">
                    <label>Evidence ID</label>
                    <p>#${e.evidence_id}</p>
                </div>
                <div class="detail-item">
                    <label>Item Type</label>
                    <p>${e.item_type}</p>
                </div>
                <div class="detail-item">
                    <label>Storage Condition</label>
                    <p>${getConditionBadge(e.storage_condition)}</p>
                </div>
                <div class="detail-item">
                    <label>Collected At</label>
                    <p>${formatDateTime(e.collection_timestamp)}</p>
                </div>
                <div class="detail-item">
                    <label>Linked Case</label>
                    <p>${e.crime_case
                        ? `#${e.crime_case.case_id} — ${e.crime_case.crime_type}`
                        : '—'}</p>
                </div>
                <div class="detail-item">
                    <label>Crime Scene</label>
                    <p>${e.crime_scene
                        ? `${e.crime_scene.location_type}, ${e.crime_scene.street_address}`
                        : '—'}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Description</label>
                    <p>${e.description || '—'}</p>
                </div>
                <div class="detail-item detail-full">
                    <label>Forensic Tags</label>
                    <div style="margin-top:5px;">${tags}</div>
                </div>
            </div>`

        document.getElementById('viewModal').classList.add('active')

    } catch (err) {
        console.error('Error viewing evidence:', err)
    }
}

window.closeViewModal = function() {
    document.getElementById('viewModal').classList.remove('active')
}

// ============================================
// ADD MODAL
// ============================================
window.openAddModal = async function() {
    // Load cases
    const { data: cases } = await supabase
        .from('crime_case')
        .select('case_id, crime_type')
        .order('case_id')

    const caseSelect = document.getElementById('caseSelect')
    caseSelect.innerHTML = '<option value="">Select Case</option>'
    cases?.forEach(c => {
        caseSelect.innerHTML +=
            `<option value="${c.case_id}">#${c.case_id} — ${c.crime_type}</option>`
    })

    // Load scenes
    const { data: scenes } = await supabase
        .from('crime_scene')
        .select('scene_id, location_type, street_address')
        .order('scene_id')

    const sceneSelect = document.getElementById('sceneSelect')
    sceneSelect.innerHTML = '<option value="">Select Scene</option>'
    scenes?.forEach(s => {
        sceneSelect.innerHTML +=
            `<option value="${s.scene_id}">#${s.scene_id} — ${s.location_type}</option>`
    })

    // Default timestamp
    const now = new Date()
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
    document.getElementById('collectionTime').value = now.toISOString().slice(0, 16)

    document.getElementById('addModal').classList.add('active')
}

window.closeAddModal = function() {
    document.getElementById('addModal').classList.remove('active')
    document.getElementById('addEvidenceForm').reset()
}

// ============================================
// ADD EVIDENCE
// ============================================
window.addEvidence = async function() {
    const itemType    = document.getElementById('itemType').value.trim()
    const caseId      = document.getElementById('caseSelect').value
    const sceneId     = document.getElementById('sceneSelect').value
    const condition   = document.getElementById('storageCondition').value
    const collected   = document.getElementById('collectionTime').value
    const desc        = document.getElementById('evidenceDesc').value.trim()
    const forensicTag = document.getElementById('forensicTag').value.trim()

    if (!itemType) { alert('Item Type is required!'); return }

    try {
        const { data: newEvidence, error } = await supabase
            .from('evidence')
            .insert([{
                item_type:            itemType,
                case_id:              caseId   || null,
                scene_id:             sceneId  || null,
                storage_condition:    condition,
                collection_timestamp: collected || null,
                description:          desc      || null
            }])
            .select()
            .single()

        if (error) throw error

        // Add forensic tag if provided
        if (forensicTag && newEvidence) {
            await supabase
                .from('forensic_tag')
                .insert([{
                    evidence_id: newEvidence.evidence_id,
                    tag_name:    forensicTag
                }])
        }

        closeAddModal()
        loadEvidence()
        showSuccess('Evidence added successfully!')

    } catch (err) {
        console.error('Error adding evidence:', err)
        alert('Error adding evidence!')
    }
}

// ============================================
// DELETE EVIDENCE
// ============================================
window.deleteEvidence = async function(id) {
    if (!confirm('Delete this evidence item?')) return

    try {
        const { error } = await supabase
            .from('evidence')
            .delete()
            .eq('evidence_id', id)

        if (error) throw error

        loadEvidence()
        showSuccess('Evidence deleted!')

    } catch (err) {
        console.error('Error deleting evidence:', err)
        alert('Error deleting evidence!')
    }
}

// ============================================
// HELPERS
// ============================================
function getConditionBadge(cond) {
    const map = {
        'Good': '<span class="badge badge-success">Good</span>',
        'Fair': '<span class="badge badge-warning">Fair</span>',
        'Poor': '<span class="badge badge-danger">Poor</span>',
    }
    return map[cond] || `<span class="badge badge-info">${cond || '—'}</span>`
}

function formatDateTime(ts) {
    if (!ts) return '—'
    return new Date(ts).toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
    })
}

function showTableError(id, cols) {
    document.getElementById(id).innerHTML = `
        <tr><td colspan="${cols}"
            style="text-align:center;color:#ef4444;padding:20px;">
            Error loading data!
        </td></tr>`
}

function showSuccess(msg) {
    const div = document.createElement('div')
    div.style.cssText = `
        position:fixed;top:20px;right:20px;background:#10b981;
        color:white;padding:15px 25px;border-radius:10px;
        font-size:14px;font-weight:600;z-index:9999;
        animation:slideInLeft 0.3s ease;
        box-shadow:0 5px 20px rgba(16,185,129,0.3);`
    div.textContent = '✓ ' + msg
    document.body.appendChild(div)
    setTimeout(() => div.remove(), 3000)
}

// ============================================
// INIT
// ============================================
loadEvidence()