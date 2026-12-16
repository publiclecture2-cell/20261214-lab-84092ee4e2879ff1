const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const viewer=$('viewer'),contents=$('contents'),hall=$('hall'),menu=$('drawer')
function show(html){
 contents.innerHTML=html
 if(!viewer.open)viewer.showModal()
 viewer.scrollTop=0
}
viewer.querySelector('.close').onclick=()=>viewer.close()
viewer.onclick=e=>{if(e.target===viewer&&e.clientX<viewer.getBoundingClientRect().left||e.target===viewer&&e.clientX>viewer.getBoundingClientRect().right)viewer.close()}
function toggleMenu(on){menu.hidden=!on;$('menuToggle').setAttribute('aria-expanded',on)}
document.addEventListener('click',e=>{

 toggleMenu(!!e.target.closest('#menuToggle')&&menu.hidden)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)})
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let moving=!reduced.matches,photos=[],tiles=[],elapsed=0,last=0,shown=true,dx=0,dy=0,mx=0,my=0
function pauseLabel(){
 $('motion').innerHTML=moving?'<svg width="18" height="18" viewBox="0 0 18 18"><path stroke="currentColor" stroke-width="2.4" d="M6 3v12m6-12v12"/></svg>':'<svg width="18" height="18" viewBox="0 0 18 18"><path fill="currentColor" d="M4 2l12 7-12 7z"/></svg>'
 $('motion').setAttribute('aria-label',moving?'사진 움직임 멈춤':'사진 움직임 재생')
}
$('motion').onclick=()=>{moving=!moving;pauseLabel()}
pauseLabel()
function photo(i){
 const x=photos[i],bike=x.id.startsWith('0_')&&true
 show(`<figure><img alt="${esc(x.caption)}" src="photos/${x.id}.jpg"><figcaption><div class="photostep"><button id="prev" aria-label="이전 사진">←</button> ${i+1} / ${photos.length} <button id="next" aria-label="다음 사진">→</button></div><small>${x.date} 공개</small><h2>${esc(x.topic)}</h2><p>${esc(x.caption)}</p><a href="${x.link}" target="_blank" rel="noopener">${esc(x.credit)} · 원문 ↗</a><small>　공공누리 제4유형</small>${bike?'<button class="write" id="toBike">기획기사 읽기 ↗</button>':''}</figcaption></figure>`)
 $('prev').onclick=()=>photo((i+photos.length-1)%photos.length)
 $('next').onclick=()=>photo((i+1)%photos.length)
 if(bike)$('toBike').onclick=()=>{viewer.close();location.href='articles/bike.html'}
}
viewer.addEventListener('keydown',e=>{if(e.key==='ArrowRight')$('next')?.click();if(e.key==='ArrowLeft')$('prev')?.click()})
document.querySelectorAll('.credits').forEach(b=>b.onclick=()=>show(`<div class="catalog"><h2>사진 출처</h2><p>서울시 내 손안에 서울 · 공공누리 제4유형<br>출처 표시 · 상업적 이용 금지 · 변경 금지</p>${photos.map((x,i)=>`<button data-pic="${i}"><img src="photos/${x.id}.jpg" alt=""><span>${esc(x.topic)}<small>${esc(x.credit)} · ${x.date}</small></span></button>`).join('')}</div>`))
contents.addEventListener('click',e=>{const t=e.target.closest('[data-pic]');if(t)photo(+t.dataset.pic)})
document.querySelectorAll('.lookup').forEach(b=>b.onclick=()=>{
 show('<div class="catalog"><h2>기사 검색</h2><input type="search" id="query" placeholder="제목이나 내용을 입력하세요" aria-label="기사 검색"><div id="matches"></div></div>')
 const q=$('query'); q.focus()
 q.oninput=()=>{const list=[...document.querySelectorAll('.story')].filter(x=>x.innerText.toLowerCase().includes(q.value.toLowerCase().trim()))
 $('matches').innerHTML=list.map(x=>'<a class="hit" href="'+x.getAttribute('href')+'">'+x.querySelector('h3').innerHTML+'</a>').join('')||'<p>검색 결과가 없습니다.</p>'}
 q.oninput()
})
// Project four rows of photographs towards a shared vanishing point.
const lanes=[
 ['0_2','9_2','16_5','5_4','11_5','7_2','9_5','13_3','8_2'],
 ['1_3','5_2','18_3','12_3','8_2','0_3','5_3','7_3','13_2'],
 ['12_3','5_3','13_2','9_4','16_6','7_3'],
 ['16_6','9_5','13_3','0_3','7_2','9_4']]
const vertical=[[-.15,-.09,-.20,.055,.025,-.085,.05,-.04,.03],[.16,.095,-.065,.13,.01,-.09,.05,-.04,.01]]
function layout(){
 const W=hall.clientWidth,H=hall.clientHeight,mobile=W<680
 const cx=W*(.502+dx*.026),cy=H*((mobile?.435:.43)+dy*.025)
 for(const t of tiles){
  const {el,l,i,n}=t,side=l<2,sign=l%2?1:-1
  const z=((i+(l===0?.30:l===1?.38:l===2?.96:1.32)-elapsed*.34+.94)%n+n)%n-.94
  const d=Math.pow(side?.796:.68,z),rad=d*(side?.536:(mobile?.37:.45))
  let alpha=Math.min(1,Math.max(0,(d-(side?.155:.18))*3.15))
  let x,y,width,height,tilt
  if(side){
    x=sign*W*rad;y=H*vertical[l][i]*Math.pow(d,.85)
    if(mobile)y*=1.12
    height=Math.min(H*(mobile?.2:.288),W*(mobile?.32:.191))*Math.pow(d,1.02)
    width=height*(t.aspect||1.48)
    tilt=sign*-1
  }else{
    y=sign*H*rad;x=W*([-0.16,.10,-.04,.16,-.02,.05][i]) * d
    if(l===3)x=-x
    width=Math.min(W*(mobile?.24:.135),H*.27)*Math.pow(d,.98)
    height=width/(t.aspect||1.5)
  }
  // A planar perspective transform keeps the original image ratio before projection.
  const k=side?Math.min(.11, .073*Math.pow(d,.15)): .085
  const a=side?(-sign*2*k/width):0,b=side?0:(-sign*2*k/height)
  const sx=side?(mobile?.21:.107):1,sy=side?1:.08
  if(!side) {
    const edge=sign===1?(mobile?.735:.82):.10
    const pos=(cy+y)/H
    alpha*=Math.max(0,Math.min(1,(sign===1?edge-pos:pos-edge)/.09))
  }
  const tx=cx+x-width/2,ty=cy+y-height/2
  el.style.width=width+'px';el.style.height=height+'px'
  el.style.transform=`translate3d(${tx}px,${ty}px,0) matrix3d(${sx-x*a},${-y*a},0,${a},${-x*b},${sy-y*b},0,${b},0,0,1,0,0,0,0,1)`
  el.style.opacity=alpha;el.style.zIndex=Math.round(d*100)
  el.tabIndex=alpha>.19?0:-1;el.style.pointerEvents=alpha>.19?'auto':'none'
 }
}
function tick(time){
 if(shown&&moving&&!viewer.open&&tiles.length&&!hall.matches(':active')){
   elapsed+=Math.min(60,time-last)/1000;dx+=(mx-dx)*.046;dy+=(my-dy)*.046;layout()
 }
 last=time;requestAnimationFrame(tick)
}
$('cover').onpointermove=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}
new IntersectionObserver(([e])=>shown=e.isIntersecting).observe(hall)
addEventListener('resize',layout)
function mount(list){
 photos=list
 lanes.forEach((lane,l)=>lane.forEach((id,i)=>{
  const j=photos.findIndex(x=>x.id===id),p=photos[j],el=document.createElement('button')
  const t={el,l,i,n:lane.length};tiles.push(t)
  el.innerHTML=`<img alt="${esc(p.topic)}" src="photos/${id}.jpg" draggable="false">`
  el.firstChild.onload=()=>{t.aspect=el.firstChild.naturalWidth/el.firstChild.naturalHeight;layout()}
  el.onclick=()=>photo(j);el.title=p.topic;hall.append(el)
 }))
 layout();requestAnimationFrame(tick)
}
mount([
  {
    "id": "0_2",
    "caption": "12월 15일부터 시범 운영을 시작하는 7단 기어 따릉이 디자인.",
    "link": "https://mediahub.seoul.go.kr/archives/2020355",
    "date": "2026.12.14",
    "credit": "서울시 내 손안에 서울",
    "topic": "7단 기어 따릉이"
  },
  {
    "id": "0_3",
    "caption": "7단 기어 따릉이 손잡이와 바구니 안내표지",
    "link": "https://mediahub.seoul.go.kr/archives/2020355",
    "date": "2026.12.14",
    "credit": "서울시 내 손안에 서울",
    "topic": "7단 기어 따릉이"
  },
  {
    "id": "1_3",
    "caption": "올해 서울광장 스케이트장은 금·토요일 운영시간을 다음 날 0시 30분까지 확대한다. 사진은 2025년 겨울.",
    "link": "https://mediahub.seoul.go.kr/archives/2020215",
    "date": "2026.12.01",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울광장 스케이트장"
  },
  {
    "id": "5_2",
    "caption": "모스그래픽 _ Open the Box(선물이 열리는 순간)",
    "link": "https://mediahub.seoul.go.kr/archives/2020369",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울라이트 DDP"
  },
  {
    "id": "5_3",
    "caption": "오요우_Greetings from the Seasons(빛나는 모든 계절)",
    "link": "https://mediahub.seoul.go.kr/archives/2020369",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울라이트 DDP"
  },
  {
    "id": "5_4",
    "caption": "성립_Between the Lines(선과 선 사이)",
    "link": "https://mediahub.seoul.go.kr/archives/2020369",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울라이트 DDP"
  },
  {
    "id": "7_2",
    "caption": "곤충 전문 강사와 함께 애벌레 사육환경을 꾸미는 학생들",
    "link": "https://mediahub.seoul.go.kr/archives/2020371",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "찾아가는 곤충교실"
  },
  {
    "id": "7_3",
    "caption": "돋보기로 배추흰나비 애벌레를 관찰하고, 관찰 기록장에 기록하는 학생들",
    "link": "https://mediahub.seoul.go.kr/archives/2020371",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "찾아가는 곤충교실"
  },
  {
    "id": "8_2",
    "caption": "서울시는 풀무원과 협업해 ‘로스팅 서울칼국수’를 출시했다.",
    "link": "https://mediahub.seoul.go.kr/archives/2020370",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울칼국수 출시"
  },
  {
    "id": "9_2",
    "caption": "서울의 밤거리를 달리는 자율주행버스 ‘청계 A01’ ©양정화",
    "link": "https://mediahub.seoul.go.kr/archives/2020249",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울 · 시민기자 양정화",
    "topic": "청계천 자율주행버스"
  },
  {
    "id": "9_4",
    "caption": "자율주행버스 ‘청계 A01’이 도로 가장자리에 정차해 있고, 승객들이 탑승하며 기념사진을 찍고 있다.",
    "link": "https://mediahub.seoul.go.kr/archives/2020249",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울 · 시민기자 양정화",
    "topic": "청계천 자율주행버스"
  },
  {
    "id": "9_5",
    "caption": "자율주행버스 내부에서 바라본 모습으로, 넓은 창문 너머로 서울 도심의 야간 도로와 차량 불빛이 보이며, 상단 모니터에는 주행 관련 정보가 표시돼 있다.",
    "link": "https://mediahub.seoul.go.kr/archives/2020249",
    "date": "2026.12.15",
    "credit": "서울시 내 손안에 서울 · 시민기자 양정화",
    "topic": "청계천 자율주행버스"
  },
  {
    "id": "11_5",
    "caption": "만성적인 수송력 부족에 시달리는 고속철도 수서역 ©강남구청",
    "link": "https://mediahub.seoul.go.kr/archives/2020280",
    "date": "2026.12.08",
    "credit": "서울시 내 손안에 서울",
    "topic": "수서역과 철도망"
  },
  {
    "id": "12_3",
    "caption": "하늘전망대 세종대로 방면 야경",
    "link": "https://mediahub.seoul.go.kr/archives/2020319",
    "date": "2026.12.10",
    "credit": "서울시 내 손안에 서울",
    "topic": "서울의 겨울 야경"
  },
  {
    "id": "13_2",
    "caption": "서울시가 연말 심야 교통 편의를 위해 택시‧버스 공급을 확대한다.",
    "link": "https://mediahub.seoul.go.kr/archives/2020321",
    "date": "2026.12.10",
    "credit": "서울시 내 손안에 서울",
    "topic": "연말 심야 교통"
  },
  {
    "id": "13_3",
    "caption": "서울역·용산역·강남역·수서역 4곳에 임시 택시승차대를 운영한다. (12월 11,17,18,24일)",
    "link": "https://mediahub.seoul.go.kr/archives/2020321",
    "date": "2026.12.10",
    "credit": "서울시 내 손안에 서울",
    "topic": "연말 심야 교통"
  },
  {
    "id": "16_5",
    "caption": "12월 26~27일 겨울 대표 민속놀이인 연날리기를 즐기며 새해 소망을 빌어보는 ‘한강바람축제’가 열린다. 사진은 2025 한강바람축제 현장",
    "link": "https://mediahub.seoul.go.kr/archives/2020324",
    "date": "2026.12.11",
    "credit": "서울시 내 손안에 서울",
    "topic": "한강 겨울 축제"
  },
  {
    "id": "16_6",
    "caption": "축제 기간 수상 프로그램도 할인된 가격으로 즐길 수 있다. 사진은 ‘온기 속의 첫 눈 요팅’ 예시 이미지",
    "link": "https://mediahub.seoul.go.kr/archives/2020324",
    "date": "2026.12.11",
    "credit": "서울시 내 손안에 서울",
    "topic": "한강 겨울 축제"
  },
  {
    "id": "18_3",
    "caption": "제네시스 GV80에 자율주행 시스템을 탑재했다.",
    "link": "https://mediahub.seoul.go.kr/archives/2020354",
    "date": "2026.12.14",
    "credit": "서울시 내 손안에 서울",
    "topic": "상암 자율주행택시"
  }
])
