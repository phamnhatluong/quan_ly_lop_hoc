// app.js - cleaned, corrected, full-featured frontend (localStorage + rule-AI)

// Helpers
const $ = id => document.getElementById(id);

// Data stores
let users = JSON.parse(localStorage.getItem('users') || '[]');
let students = JSON.parse(localStorage.getItem('students') || '[]');
let evaluations = JSON.parse(localStorage.getItem('evaluations') || '{}'); // {studentId: [{by,text,time}]}
let currentUser = null;
let selectedStudents = new Set();

// Utilities
function saveAll(){ localStorage.setItem('users', JSON.stringify(users)); localStorage.setItem('students', JSON.stringify(students)); localStorage.setItem('evaluations', JSON.stringify(evaluations)); }
function uid(){ return Date.now() + Math.floor(Math.random()*9999); }

// Bootstrap sample data
(function bootstrap(){
  if(!users.length){
    users = [
      {id:uid(), username:'gvbm', password:'123', role:'teacher_subject', fullname:'Giáo viên Bộ Môn'},
      {id:uid(), username:'gvcn', password:'123', role:'teacher_homeroom', fullname:'Giáo viên Chủ Nhiệm'},
      {id:uid(), username:'hs1', password:'123', role:'student', fullname:'Nguyễn Văn A', studentId:1}
    ];
  }
  if(!students.length){
    students = [
      {id:1,name:'Nguyễn Văn A',grades:[8,7.5,9],avg:8.17,attendance:95,activities:3,history:[7.5,8,8.17]},
      {id:2,name:'Trần Thị B',grades:[6,5.5,6.5],avg:6.0,attendance:78,activities:1,history:[6.5,6.2,6.0]},
      {id:3,name:'Lê Văn C',grades:[9,9.5,10],avg:9.5,attendance:99,activities:5,history:[9.0,9.3,9.5]}
    ];
  }
  if(!Object.keys(evaluations).length){
    evaluations = {1:[{by:'Giáo viên Bộ Môn', text:'Làm tốt, tiếp tục phát huy', time:Date.now()}], 2:[], 3:[]};
  }
  saveAll();
})();

// ---------- DOM-ready wiring ----------
window.addEventListener('DOMContentLoaded', ()=> {
  // auth buttons
  $('btn-register').addEventListener('click', doRegister);
  $('btn-login').addEventListener('click', doLogin);

  // panels
  $('btn-add-student').addEventListener('click', addStudent);
  $('btn-import-students').addEventListener('click', importStudents);
  $('btn-edit-grades').addEventListener('click', editGrades);
  $('btn-write-eval').addEventListener('click', writeEvaluation);
  $('btn-ai-self').addEventListener('click', aiEvaluateSelf);

  // multi-select controls
  $('btn-select-all').addEventListener('click', selectAllStudents);
  $('btn-unselect-all').addEventListener('click', unselectAllStudents);
  $('btn-debug-selected').addEventListener('click', debugSelected);

  // chat
  $('btn-chat-send').addEventListener('click', sendChat);

  // initial render
  renderStudents();
  renderProfile();
  renderChatWelcome();
});

// ---------- AUTH ----------
function doRegister(){
  const role = $('reg-role').value;
  const fullname = $('reg-fullname').value.trim();
  const username = $('reg-username').value.trim();
  const password = $('reg-password').value;
  if(!fullname || !username || !password) return alert('Điền đủ thông tin đăng ký');
  if(users.find(u=>u.username===username)) return alert('Tên đăng nhập đã tồn tại');
  const user = {id: uid(), username, password, role, fullname};
  users.push(user); saveAll();
  alert('Đăng ký thành công. Bạn có thể đăng nhập ngay.');
  $('reg-fullname').value=''; $('reg-username').value=''; $('reg-password').value='';
}

function doLogin(){
  const username = $('login-username').value.trim();
  const password = $('login-password').value;
  const user = users.find(u => u.username === username && u.password === password);
  if(!user) return alert('Sai tên đăng nhập hoặc mật khẩu');
  currentUser = user;
  onLogin();
}

function onLogin(){
  $('auth').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('top-right').innerHTML = `Xin chào ${currentUser.fullname} <button onclick="doLogout()">Đăng xuất</button>`;
  applyRoleUI();
  renderStudents();
  renderProfile();
  renderChatWelcome();
}

function doLogout(){
  currentUser = null;
  $('auth').classList.remove('hidden');
  $('app').classList.add('hidden');
  $('top-right').innerHTML = '';
}

// ---------- Role UI ----------
function applyRoleUI(){
  document.querySelectorAll('.only-student').forEach(el => el.style.display = (currentUser.role === 'student') ? 'block' : 'none');
  document.querySelectorAll('.only-teacher').forEach(el => el.style.display = (currentUser.role === 'teacher_subject' || currentUser.role === 'teacher_homeroom') ? 'block' : 'none');
  document.querySelectorAll('.only-homeroom').forEach(el => el.style.display = (currentUser.role === 'teacher_homeroom') ? 'block' : 'none');
  document.querySelectorAll('.only-subject').forEach(el => el.style.display = (currentUser.role === 'teacher_subject') ? 'block' : 'none');
}

// ---------- Students management ----------
function addStudent(){
  if(!currentUser || currentUser.role !== 'teacher_homeroom') return alert('Chỉ giáo viên chủ nhiệm mới được thêm học sinh');
  const name = $('name-input').value.trim();
  const gradesRaw = $('grades-input').value.trim();
  const attendance = Number($('attendance-input').value || 0);
  const activities = Number($('activities-input').value || 0);
  if(!name) return alert('Nhập tên học sinh');
  const grades = gradesRaw ? gradesRaw.split(',').map(x=>Number(x.trim())).filter(x=>!isNaN(x)) : [];
  const avg = grades.length ? Number((grades.reduce((a,b)=>a+b,0)/grades.length).toFixed(2)) : 0;
  const s = {id: uid(), name, grades, avg, attendance, activities, history: []};
  students.unshift(s); saveAll();
  $('name-input').value=''; $('grades-input').value=''; $('attendance-input').value='100'; $('activities-input').value='0';
  renderStudents(); alert('Thêm học sinh thành công');
}

function importStudents(){
  const file = document.createElement('input'); file.type = 'file'; file.accept = '.json';
  file.onchange = e => {
    const f = e.target.files[0];
    if(!f) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const arr = JSON.parse(ev.target.result);
        if(!Array.isArray(arr)) throw new Error('Expected array');
        students = arr.concat(students);
        saveAll(); renderStudents();
        alert('Import xong');
      } catch(err) {
        alert('File không đúng định dạng JSON mảng');
      }
    };
    r.readAsText(f);
  };
  file.click();
}

// bulk add from pasted text (each line: name, g1, g2, ..., attendance, activities)
function bulkAddStudentsFromText(text){
  const lines = text.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  lines.forEach(row => {
    const parts = row.split(',').map(p => p.trim());
    if(parts.length < 1) return;
    const name = parts[0];
    const nums = parts.slice(1).map(Number).filter(n => !isNaN(n));
    const activities = nums.length ? nums.pop() : 0;
    const attendance = nums.length ? nums.pop() : 0;
    const grades = nums;
    const avg = grades.length ? Number((grades.reduce((a,b)=>a+b,0)/grades.length).toFixed(2)) : 0;
    students.unshift({id: uid(), name, grades, avg, attendance, activities, history: []});
  });
  saveAll(); renderStudents();
}

// ---------- Selection (single/multiple) ----------
function toggleSelectStudent(id, checked){
  if(checked) selectedStudents.add(id); else selectedStudents.delete(id);
}
function selectAllStudents(){
  students.forEach(s => selectedStudents.add(s.id)); renderStudents();
}
function unselectAllStudents(){ selectedStudents.clear(); renderStudents(); }
function debugSelected(){
  const names = students.filter(s => selectedStudents.has(s.id)).map(s=>s.name);
  alert('Đã chọn: ' + (names.length ? names.join(', ') : 'Không chọn ai'));
}

// ---------- Edit grades ----------
function editGrades(){
  if(!currentUser || currentUser.role !== 'teacher_subject') return alert('Chỉ giáo viên bộ môn được sửa điểm');
  const name = $('edit-student-name').value.trim();
  const gradesRaw = $('edit-grades').value.trim();
  if(!name || !gradesRaw) return alert('Nhập đủ thông tin');
  const s = students.find(x => x.name.toLowerCase() === name.toLowerCase());
  if(!s) return alert('Không tìm thấy học sinh');
  const grades = gradesRaw.split(',').map(x => Number(x.trim())).filter(x => !isNaN(x));
  s.grades = grades;
  s.avg = grades.length ? Number((grades.reduce((a,b)=>a+b,0)/grades.length).toFixed(2)) : 0;
  s.history = s.history || []; s.history.push(s.avg);
  saveAll(); renderStudents(); viewStudent(s.id);
  alert('Cập nhật điểm thành công');
}

// ---------- Evaluations ----------
function writeEvaluation(){
  if(!currentUser || (currentUser.role !== 'teacher_subject' && currentUser.role !== 'teacher_homeroom')) return alert('Chỉ giáo viên mới viết nhận xét');
  const name = $('eval-student-name').value.trim();
  const text = $('eval-text').value.trim();
  if(!name || !text) return alert('Nhập đủ thông tin');
  const s = students.find(x => x.name.toLowerCase() === name.toLowerCase());
  if(!s) return alert('Không tìm thấy học sinh');
  evaluations[s.id] = evaluations[s.id] || [];
  evaluations[s.id].push({by: currentUser.fullname, text, time: Date.now()});
  saveAll(); renderProfile(); alert('Gửi nhận xét xong');
  $('eval-text').value = '';
}

// ---------- AI (rule-based) ----------
function localAI(s){
  const avg = Number(s.avg || 0), att = Number(s.attendance || 0), act = Number(s.activities || 0);
  const parts = [];
  if(avg >= 9) parts.push('Xuất sắc: thử thách nâng cao.');
  else if(avg >= 8) parts.push('Rất tốt: củng cố và mở rộng.');
  else if(avg >= 7) parts.push('Khá: tăng luyện tập thực hành.');
  else if(avg >= 6) parts.push('Trung bình: cần ôn định kỳ.');
  else parts.push('Cần hỗ trợ: lập kế hoạch ôn tập.');

  if(att < 80) parts.push('Chuyên cần thấp: liên hệ phụ huynh.');
  if(act < 2) parts.push('Ít hoạt động: khuyến khích tham gia CLB.');

  return `AI (Thầy Vui): ${s.name} — ${parts.join(' ')}`;
}

function aiEvaluate(){
  const name = $('ai-student-name') ? $('ai-student-name').value.trim() : null;
  if(!name) return alert('Nhập tên học sinh');
  const s = students.find(x => x.name.toLowerCase() === name.toLowerCase());
  if(!s) return alert('Không tìm thấy học sinh');
  $('ai-result').innerText = localAI(s);
}

function aiEvaluateSelf(){
  if(!currentUser || currentUser.role !== 'student') return alert('Chỉ học sinh mới dùng tính năng này');
  const s = students.find(x => (currentUser.studentId && x.id === currentUser.studentId) || x.name === currentUser.fullname);
  if(!s) return alert('Bạn chưa được liên kết với hồ sơ học sinh');
  $('ai-result').innerText = localAI(s);
}

// ---------- Chat ----------
function sendChat(){
  const txt = $('chat-input').value.trim();
  if(!txt) return;
  appendChat('user', txt);
  const m = txt.match(/gợi ý về\s+(.+)/i);
  if(m){
    const name = m[1].trim();
    const s = students.find(x => x.name.toLowerCase() === name.toLowerCase());
    setTimeout(()=> appendChat('ai', s ? localAI(s) : `Không tìm thấy ${name}`), 600);
  } else if(/quét lớp/i.test(txt)){
    setTimeout(()=> appendChat('ai', supervisorScan()), 600);
  } else {
    setTimeout(()=> appendChat('ai', 'Thầy: Hỏi rõ hơn hoặc dùng: "gợi ý về <tên>"'), 600);
  }
  $('chat-input').value = '';
}

function appendChat(kind, text){
  const body = $('chat-body');
  const div = document.createElement('div');
  div.className = kind === 'user' ? 'msg-user' : 'msg-ai';
  div.innerText = text;
  body.appendChild(div);
  body.scrollTop = body.scrollHeight;
}
function renderChatWelcome(){ appendChat('ai','Chào! Thầy Vui đây. Hỏi: "gợi ý về <tên>"'); }

// ---------- Supervisor ----------
function supervisorScan(){
  const flags = [];
  students.forEach(s => {
    if(s.avg < 6) flags.push(`${s.name}: điểm thấp (${s.avg})`);
    else if(s.avg < 7) flags.push(`${s.name}: cần cải thiện (${s.avg})`);
    if(s.attendance < 80) flags.push(`${s.name}: chuyên cần thấp (${s.attendance}%)`);
    if(Array.isArray(s.history) && s.history.length >= 3){
      const last = s.history.slice(-3);
      if(last[2] < last[1] && last[1] < last[0]) flags.push(`${s.name}: xu hướng giảm`);
    }
  });
  if(!flags.length) return 'Lớp ổn. Không phát hiện vấn đề lớn.';
  return 'Phát hiện:\n' + flags.join('\n');
}

// ---------- Render / View ----------
function renderStudents(){
  const box = $('list');
  box.innerHTML = '';
  students.forEach(s => {
    const row = document.createElement('div');
    row.className = 'student-row';
    row.innerHTML = `
      <input type="checkbox" ${selectedStudents.has(s.id) ? 'checked' : ''} onchange="toggleSelectStudent(${s.id}, this.checked)">
      <div style="flex:1">
        <strong>${s.name}</strong>
        <div class="meta">${s.avg} điểm • ${s.attendance}% chuyên cần</div>
      </div>
      <div style="display:flex;gap:6px">
        <button onclick="viewStudent(${s.id})">Xem</button>
      </div>
    `;
    box.appendChild(row);
  });
}

function viewStudent(id){
  const s = students.find(x => x.id === id);
  if(!s) return alert('Không tìm thấy');
  const evals = (evaluations[s.id] || []).map(ev => `<div><strong>${ev.by}</strong> (${new Date(ev.time).toLocaleString()}): ${ev.text}</div>`).join('') || '<div>Chưa có nhận xét</div>';
  const html = `<h4>${s.name}</h4>
    <div>Điểm: ${s.avg}</div>
    <div>Chuyên cần: ${s.attendance}%</div>
    <div>Hoạt động: ${s.activities}</div>
    <h5>Nhận xét</h5>${evals}`;
  $('profile').innerHTML = html;
}

function renderProfile(){
  const p = $('profile');
  if(!currentUser) { p.innerHTML = ''; return; }
  if(currentUser.role === 'student'){
    const s = students.find(x => (currentUser.studentId && x.id === currentUser.studentId) || x.name === currentUser.fullname);
    if(!s) p.innerHTML = 'Bạn chưa được liên kết với hồ sơ học sinh.';
    else {
      const evs = (evaluations[s.id] || []).map(e => `<div><strong>${e.by}</strong> (${new Date(e.time).toLocaleString()}): ${e.text}</div>`).join('') || '<div>Chưa có nhận xét</div>';
      p.innerHTML = `<h4>${s.name}</h4><div>Điểm: ${s.avg}</div><div>Chuyên cần: ${s.attendance}%</div><h5>Nhận xét</h5>${evs}`;
    }
  } else {
    p.innerHTML = `<div>Vai trò: ${currentUser.role} <br> Họ tên: ${currentUser.fullname}</div>`;
  }
}

// helper to call from inline onchange
window.toggleSelectStudent = function(id, checked){
  toggleSelectStudent(id, checked);
};
function toggleSelectStudent(id, checked){ if(checked) selectedStudents.add(id); else selectedStudents.delete(id); }

// expose some for console/testing
window.selectAllStudents = selectAllStudents;
window.unselectAllStudents = unselectAllStudents;
window.debugSelected = function(){
  const names = students.filter(s => selectedStudents.has(s.id)).map(s=>s.name);
  alert('Đã chọn: ' + (names.length ? names.join(', ') : 'Không chọn ai'));
};

// convenience view used above (kept for legacy)
window.view = viewStudent;

// initial welcome if already logged in
if(currentUser){ applyRoleUI(); renderStudents(); renderProfile(); renderChatWelcome(); }
