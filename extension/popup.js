const statusBadge = document.getElementById('status-badge')
const toggleBtn = document.getElementById('toggle-btn')
const titleInput = document.getElementById('title')
const langSelect = document.getElementById('lang')
const apiSelect = document.getElementById('apiBase')
const errorBox = document.getElementById('error-box')
const feed = document.getElementById('feed')

let isRecording = false

function renderState({ vfRecording = false, vfSegments = [], vfError = null }) {
  isRecording = Boolean(vfRecording)
  statusBadge.textContent = isRecording ? 'Live' : 'Idle'
  statusBadge.className = isRecording ? 'badge live' : 'badge'
  toggleBtn.textContent = isRecording ? 'Stop Transcribing' : 'Start Transcribing Tab'
  toggleBtn.className = isRecording ? 'btn-danger' : 'btn-primary'

  if (vfError) {
    errorBox.textContent = vfError
    errorBox.style.display = 'block'
  } else {
    errorBox.style.display = 'none'
  }

  if (vfSegments.length > 0) {
    feed.style.display = 'block'
    feed.innerHTML = vfSegments
      .map(
        (s) => `
        <div class="seg">
          <div class="seg-meta">${s.speaker_label} · ${s.detected_language}</div>
          <div>${s.original_text}</div>
          ${s.translation_en ? `<div class="seg-en">EN: ${s.translation_en}</div>` : ''}
        </div>`
      )
      .join('')
    feed.scrollTop = feed.scrollHeight
  } else {
    feed.style.display = 'none'
  }
}

chrome.storage.local.get(['vfRecording', 'vfSegments', 'vfError'], renderState)
chrome.storage.onChanged.addListener(() => {
  chrome.storage.local.get(['vfRecording', 'vfSegments', 'vfError'], renderState)
})

toggleBtn.addEventListener('click', async () => {
  errorBox.style.display = 'none'
  if (!isRecording) {
    const res = await chrome.runtime.sendMessage({
      type: 'START_CAPTURE',
      language: langSelect.value,
      apiBase: apiSelect.value,
      meetingTitle: titleInput.value.trim(),
    })
    if (!res?.ok) {
      errorBox.textContent = res?.error || 'Could not start tab capture.'
      errorBox.style.display = 'block'
    }
  } else {
    await chrome.runtime.sendMessage({ type: 'STOP_CAPTURE' })
  }
})
