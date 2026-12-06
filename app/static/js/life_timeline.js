import {LifeMap, ageOn, ageStages, bounds, categories, iso, ordinal, palette, stageAt, todayIn} from './life_timeline_map.js';

const $ = id => document.getElementById('tl-' + id);
const endpoint = '/api/life-timeline';
const map = new LifeMap($('canvas'));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const format = new Intl.NumberFormat('zh-CN');
const preset = {
    '人生阶段':'例如学前、小学、工作。请只填写你想记录的真实阶段。',
    '职业阶段':'例如职业探索、第一份工作、职业转型。',
    '家庭与关系':'例如独立生活、伴侣关系、育儿阶段。',
};
let state, today, zone, schemeId, focusDay, selectedDay, eventId, stageIndex;
let range='full', custom, highlight, events=new Map(), saving=false;
let replaying=false, resume=true, memoryId, pausedAt=0, playbackTimer;
let mapWidth=0;

function element(tag, text, attrs={}) {
    const node=document.createElement(tag);
    node.textContent=text;
    Object.assign(node,attrs);
    return node;
}
function button(label, action) { return element('button',label,{type:'button',onclick:action}); }
function feedback(message='', error=false) {
    const target=document.querySelector('dialog[open] .tl-dialog-status') || $('status');
    target.textContent=message;
    target.classList.toggle('tl-error',error);
}
function scheme(data=state.data) { return data.schemes.find(item=>item.id===schemeId) || data.schemes.find(item=>item.name==='年龄阶段') || data.schemes[0]; }
function elapsed() { return today-ordinal(state.data.birth); }
function fullRange() {
    const first=ordinal(state.data.birth);
    return [first,Math.max(first+state.data.total_days-1,today,...state.data.events.map(event=>ordinal(event.end || event.date)))];
}
function interval() {
    const [first,last]=fullRange(), stages=bounds(scheme()?.stages || []);
    if(range==='custom') return [Math.max(first,custom[0]),Math.min(last,custom[1])];
    if(range==='stage') return [Math.max(first,custom.first),Math.min(last,Number.isFinite(custom.last)?custom.last:today)];
    if(range==='current'||range==='recent'){
        const current=stageAt(stages,today), before=stages.filter(stage=>stage.first<=today);
        if(range==='current' && current) return [Math.max(first,current.first),Math.min(last,Number.isFinite(current.last)?current.last:today)];
        if(range==='recent' && before.length){
            const end=before.at(-1).last;
            return [Math.max(first,before.slice(-3)[0].first),Math.min(last,Number.isFinite(end)?end:today)];
        }
    }
    return [first,last];
}
function collectEvents(){
    events=new Map();
    for(const event of state.data.events){
        const day=ordinal(event.date);
        if(!events.has(day)) events.set(day,[]);
        events.get(day).push(event);
    }
}
function redraw() {
    if(!state?.data || $('board').hidden) return;
    const data=state.data, [first,last]=interval();
    const stages=bounds(scheme()?.stages || []);
    collectEvents();
    $('board').classList.toggle('tl-still',!data.animation);
    const length=fullRange()[1]-fullRange()[0]+1, walked=elapsed();
    $('length').textContent='LIFE TIMELINE · '+format.format(length)+' DAYS';
    $('stats').hidden=!data.show_stats;
    $('elapsed').textContent=format.format(walked);
    $('percent').textContent=(walked/length*100).toFixed(2)+'%';
    $('future').textContent=format.format(length-walked);
    $('view-title').textContent=(scheme()?.name || '无分类')+' · '+iso(first)+' — '+iso(last);
    $('jump').min=data.birth;
    $('jump').max=iso(fullRange()[1]);
    map.draw({first,last,today,stages,events,highlight,full:range==='full'});
    map.place($('glow'),today);
    map.place($('selected'),focusDay);
    const active=data.events.find(event=>event.id===memoryId);
    map.place($('replay-point'),active ? ordinal(active.date):null);
    for(const node of document.querySelectorAll('[data-range]')) node.setAttribute('aria-pressed',String(node.dataset.range===range));
}
function refreshControls() {
    const selected=scheme();
    $('schemes').replaceChildren(...state.data.schemes.map(item=>{
        const node=button(item.name,()=>{
            interact();schemeId=item.id;highlight=null;
            if(range==='stage') range='full';
            refreshControls();redraw();
        });
        node.setAttribute('aria-pressed',String(item.id===selected?.id));
        return node;
    }));
    $('legend').replaceChildren(...bounds(selected?.stages || []).filter(stage=>stage.first<=fullRange()[1]).map(stage=>{
        const node=button(stage.name,()=>{
            interact();highlight=highlight?.start===stage.start?null:stage;redraw();
        });
        const dot=element('i','',{className:'tl-dot'});
        dot.style.background=stage.color;
        node.prepend(dot);
        node.title=stage.start+' 至 '+(stage.end||'开放结束日期');
        node.ondblclick=()=>{interact();range='stage';custom=stage;highlight=null;redraw();};
        return node;
    }));
}
async function api(method, body, suffix='') {
    const response=await fetch(endpoint+suffix,{method,cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
    if(!response.ok) {
        const error=await response.json().catch(()=>({}));
        throw new Error(error.error || '请求暂时无法完成。');
    }
    return response.json();
}
async function save(data) {
    if(saving) return false;
    saving=true;
    try {
        state=await api('PUT',{revision:state.revision,...data});
        zone=state.timezone;
        $('setup').hidden=true;$('board').hidden=false;
        if(['stage','custom'].includes(range) && interval()[1]<interval()[0]) range='full';
        refreshControls();redraw();feedback('已保存。');
        return true;
    } catch(error) {
        feedback(error.message,true);return false;
    } finally {saving=false;}
}
function startData(birth) {
    return {
        birth,total_days:30000,show_stats:true,animation:true,autoplay:true,events:[],
        schemes:['人生阶段','年龄阶段','职业阶段','家庭与关系','自定义'].map(name=>({
            id:crypto.randomUUID(),name,stages:name==='年龄阶段'?ageStages(birth):[],
        })),
    };
}
$('initial').onsubmit=event=>{event.preventDefault();save(startData(event.currentTarget.elements.birth.value));};

function nowRange(value) {
    interact();
    const stages=bounds(scheme()?.stages || []);
    if(value==='current' && !stageAt(stages,today)){
        feedback('今天尚未归入此分类的阶段，可在设置里补充。');return;
    }
    if(value==='recent' && !stages.some(stage=>stage.first<=today)){
        feedback('这套分类尚无已经开始的阶段。');return;
    }
    range=value;feedback();redraw();
}
for(const node of document.querySelectorAll('[data-range]')) node.onclick=()=>nowRange(node.dataset.range);
$('range-open').onclick=()=>{interact();$('range-form').hidden=!$('range-form').hidden;};
$('range-form').onsubmit=event=>{
    event.preventDefault();
    const form=event.currentTarget, first=ordinal(form.elements.from.value), last=ordinal(form.elements.to.value);
    const [min,max]=fullRange();
    if(first>last || first<min || last>max){feedback('请选择地图内的起止日期。',true);return;}
    interact();range='custom';custom=[first,last];form.hidden=true;feedback();redraw();
};
function locate(day, scroll=true) {
    interact();
    if(!map.point(day)){range='full';redraw();}
    focusDay=day;map.place($('selected'),day);
    if(scroll){
        const point=map.point(day);
        const rect=$('canvas').getBoundingClientRect();
        if(point && (rect.top+point.y<65 || rect.top+point.y>innerHeight-70)){
            window.scrollBy({top:rect.top+point.y-innerHeight*.43,behavior:motion.matches?'instant':'smooth'});
        }
    }
}
$('today').onclick=()=>locate(today);
$('jump').onchange=()=>{
    const day=ordinal($('jump').value),[first,last]=fullRange();
    if(day>=first && day<=last){locate(day);openDay(day);}
};

for(const dialog of document.querySelectorAll('.tl-dialog')){
    const status=element('p','',{className:'tl-dialog-status'});
    status.setAttribute('role','status');
    dialog.querySelector('header').after(status);
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{status.textContent='';pausedAt=Date.now();});
}
function stageList() {
    const item=scheme(), list=$('stage-list');
    const title=element('div','',{className:'tl-actions'});
    if(item){
        title.append(element('strong',item.name),button('重命名',async()=>{
            const name=prompt('分类名称',item.name)?.trim();
            if(!name || name===item.name) return;
            const data=structuredClone(state.data);
            scheme(data).name=name;
            if(await save(data)) stageList();
        }),button('删除分类',async()=>{
            if(!confirm('删除这套阶段分类？日期与事件会保留。'))return;
            const data=structuredClone(state.data);
            data.schemes=data.schemes.filter(entry=>entry.id!==item.id);
            if(await save(data)){schemeId=scheme()?.id;range='full';refreshControls();redraw();stageList();}
        }));
    }
    list.replaceChildren(title);
    if(!item) return;
    if(!item.stages.length) list.append(element('p',preset[item.name]||'还没有阶段。'));
    item.stages.forEach((stage,index)=>{
        const node=element('div','',{className:'tl-entry'});
        const copy=element('div','');
        const marker=element('i','',{className:'tl-dot'});
        marker.style.background=stage.color;
        copy.append(marker,document.createTextNode(' '+stage.name),element('p',stage.start+' — '+(stage.end||'开放结束日期')));
        const actions=element('div','',{className:'tl-actions'});
        actions.append(button('编辑',()=>editStage(index)),button('删除',async()=>{
            if(!confirm('删除「'+stage.name+'」阶段？')) return;
            const data=structuredClone(state.data);
            scheme(data).stages.splice(index,1);
            if(await save(data)) stageList();
        }));
        node.append(copy,actions);list.append(node);
    });
}
$('settings').onclick=()=>{
    interact();const f=$('profile');
    for(const key of ['birth','total_days'])f.elements[key].value=state.data[key];
    for(const key of ['show_stats','animation','autoplay']) f.elements[key].checked=state.data[key];
    $('stage-form').hidden=true;stageList();$('settings-dialog').showModal();
};
$('profile').onsubmit=async event=>{
    event.preventDefault();
    const f=event.currentTarget,data=structuredClone(state.data);
    const old=data.birth;
    data.birth=f.elements.birth.value;data.total_days=Number(f.elements.total_days.value);
    for(const key of ['show_stats','animation','autoplay']) data[key]=f.elements[key].checked;
    if(old!==data.birth){
        for(const item of data.schemes) if(JSON.stringify(item.stages)===JSON.stringify(ageStages(old))) item.stages=ageStages(data.birth);
        if(data.events.some(item=>item.date<data.birth) || data.schemes.some(item=>item.stages.some(stage=>stage.start<data.birth))){
            feedback('出生日期晚于已有阶段或事件，请先调整记录。',true);return;
        }
    }
    if(await save(data)) stageList();
};
function editStage(index) {
    if(!scheme()){feedback('请先新建一套分类。',true);return;}
    stageIndex=index;
    const stage=scheme().stages[index], f=$('stage-form');
    f.elements.name.value=stage?.name||'';f.elements.start.value=stage?.start||iso(today);
    f.elements.end.value=stage?.end||'';f.elements.color.value=stage?.color||palette[scheme().stages.length%palette.length];
    f.hidden=false;f.elements.name.focus();
}
$('stage-add').onclick=()=>editStage(-1);
$('scheme-add').onclick=async()=>{
    const name=prompt('新分类名称')?.trim();
    if(!name)return;
    const data=structuredClone(state.data), item={id:crypto.randomUUID(),name,stages:[]};
    data.schemes.push(item);
    if(await save(data)){schemeId=item.id;range='full';highlight=null;refreshControls();redraw();stageList();}
};
$('stage-form').onsubmit=async event=>{
    event.preventDefault();
    const f=event.currentTarget,data=structuredClone(state.data), values=f.elements;
    const stage={name:values.name.value.trim(),start:values.start.value,end:values.end.value||null,color:values.color.value};
    const target=scheme(data).stages;
    const overlaps=target.some((other,index)=>index!==stageIndex && (!other.end || stage.start<=other.end) && (!stage.end || other.start<=stage.end));
    if(!stage.name || stage.start<data.birth || (stage.end && stage.end<stage.start) || overlaps){
        feedback('阶段日期须在出生后、顺序正确，且同一分类内不能重叠。',true);return;
    }
    if(stageIndex<0) target.push(stage);else target[stageIndex]=stage;
    if(await save(data)){f.hidden=true;stageList();}
};

const describeDay=day=>{
    const stage=stageAt(bounds(scheme()?.stages||[]),day);
    return '人生第 '+format.format(day-ordinal(state.data.birth)+1)+' 天 · '+ageOn(state.data.birth,day)+' 岁'+(stage?' · '+stage.name:'');
};
function eventDate(event){
    return {day:event.date,month:'约 '+event.date.slice(0,7),year:'约 '+event.date.slice(0,4),age:'约 '+event.time_label,stage:'约 '+event.time_label}[event.precision];
}
function showDay(){
    $('day-title').textContent=iso(selectedDay);$('day-info').textContent=describeDay(selectedDay);
    const list=$('day-events');list.replaceChildren();
    for(const event of events.get(selectedDay)||[]){
        const article=element('article','',{className:'tl-entry'}), copy=element('div','');
        const meta=eventDate(event)+' · '+event.categories.map(key=>categories[key][0]).join('、');
        copy.append(element('small',meta),element('h3',event.title),element('p',event.description));
        if(event.people) copy.append(element('small','相关人物 · '+event.people));
        const actions=element('div','',{className:'tl-actions'});
        actions.append(button('编辑',()=>editEvent(event)),button('删除',async()=>{
            if(!confirm('删除「'+event.title+'」？'))return;
            const data=structuredClone(state.data);data.events=data.events.filter(item=>item.id!==event.id);
            if(await save(data)){showDay();$('event-form').hidden=true;}
        }));
        article.append(copy,actions);list.append(article);
    }
    if(!list.children.length)list.append(element('p','这一天还没有记录。'));
}
function openDay(day) {
    interact();selectedDay=day;showDay();$('event-form').hidden=true;
    if(!$('day-dialog').open) $('day-dialog').showModal();
}
function editEvent(event) {
    const f=$('event-form');
    eventId=event?.id;
    for(const key of ['title','description','end','time_label','people'])f.elements[key].value=event?.[key]||'';
    f.elements.precision.value=event?.precision||'day';f.elements.date.value=event?.date||iso(selectedDay);
    f.elements.private.checked=event?.private??true;f.elements.replay.checked=event?.replay??false;
    for(const node of $('event-categories').querySelectorAll('input')) node.checked=(event?.categories || [selectedDay>today?'wish':'daily']).includes(node.value);
    f.hidden=false;f.elements.title.focus();
}
$('event-categories').append(...Object.entries(categories).map(([key,[name]])=>{
    const label=element('label',''), input=element('input','',{type:'checkbox',value:key});
    label.append(input,document.createTextNode(name));return label;
}));
$('new-event').onclick=()=>editEvent();
$('event-form').onsubmit=async event=>{
    event.preventDefault();
    const f=event.currentTarget, v=f.elements, data=structuredClone(state.data);
    const previous=data.events.find(item=>item.id===eventId);
    const record={...previous,id:eventId||crypto.randomUUID(),importance:previous?.importance||3};
    for(const key of ['title','description','date','precision','time_label','people']) record[key]=v[key].value.trim();
    record.end=v.end.value||null;record.private=v.private.checked;record.replay=v.replay.checked;
    record.categories=[...$('event-categories').querySelectorAll('input:checked')].map(input=>input.value);
    if(!record.title||!record.categories.length||record.date<data.birth||(record.end&&record.end<record.date)
        || (['age','stage'].includes(record.precision)&&!record.time_label)){
        feedback('请检查标题、日期、时间说明和分类。',true);return;
    }
    if(['month','year'].includes(record.precision)){
        const candidate=record.precision==='month'?record.date.slice(0,7)+'-01':record.date.slice(0,4)+'-01-01';
        record.date=candidate<data.birth?data.birth:candidate;
    }
    if(previous) data.events[data.events.indexOf(previous)]=record;else data.events.push(record);
    if(await save(data)){selectedDay=ordinal(record.date);showDay();f.hidden=true;}
};

function dayAt(event){
    const rect=$('canvas').getBoundingClientRect();
    return map.hit(event.clientX-rect.left,event.clientY-rect.top);
}
$('canvas').onpointermove=event=>{
    if(event.pointerType==='touch')return;
    const day=dayAt(event), tip=$('tooltip');
    if(day===null){tip.hidden=true;return;}
    interact(false);
    const items=events.get(day)||[];
    tip.textContent=iso(day)+'\n'+describeDay(day)+'\n'+(items.length ? items.length+' 条事件 · '+items.slice(0,3).map(item=>item.title).join('、'):'暂无人生事件');
    tip.hidden=false;
    tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,event.clientX+13))+'px';
    tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-8,event.clientY+14))+'px';
};
$('canvas').onpointerleave=()=>{$('tooltip').hidden=true;pausedAt=Date.now();};
$('canvas').onclick=event=>{
    const day=dayAt(event);
    if(day!==null){$('tooltip').hidden=true;locate(day,false);openDay(day);}
};
$('canvas').onkeydown=event=>{
    const shift={ArrowLeft:-1,ArrowRight:1,ArrowUp:-map.cols,ArrowDown:map.cols}[event.key];
    const day=map.point(focusDay)?focusDay:Math.max(map.first,Math.min(today,map.first+map.count-1));
    if(shift){
        event.preventDefault();locate(Math.max(map.first,Math.min(map.first+map.count-1,day+shift)));
        $('canvas').setAttribute('aria-label',iso(focusDay)+' '+describeDay(focusDay)+'，按 Enter 查看');
    }
    if(event.key==='Enter'){event.preventDefault();openDay(day);}
};

function queue() {
    const filter=$('filter').value;
    return state.data.events.filter(event=>{
        const day=ordinal(event.date);
        if(!event.replay||event.private||!map.point(day))return false;
        if(filter==='anniversary')return day<today&&event.precision==='day'&&event.date.slice(5)===iso(today).slice(5);
        if(filter==='all')return day<=today&&!event.categories.includes('wish');
        return event.categories.includes(filter) && (filter==='wish'||day<=today);
    }).sort((left,right)=>left.date.localeCompare(right.date)||left.id.localeCompare(right.id));
}
function playState(active) {
    replaying=active;clearTimeout(playbackTimer);
    $('play').textContent=active?'暂停':'播放';
    if(active) playbackTimer=setTimeout(()=>advance(1,true),Number($('speed').value));
}
function interact(clear=true){
    if(clear) {
        memoryId=null;$('memory').hidden=true;map.place($('replay-point'),null);
    }
    if(replaying)playState(false);
    pausedAt=Date.now();
}
function advance(direction,autoplay=false){
    const available=queue();
    if(!available.length){
        playState(false); memoryId=null;map.place($('replay-point'),null);
        const panel=$('memory');panel.hidden=false;panel.querySelector('small').textContent='';
        panel.querySelector('h3').textContent='当前范围暂无可回放的记录';panel.querySelector('p').textContent='';
        return;
    }
    const last=available.findIndex(item=>item.id===memoryId);
    const next=$('order').value==='random'&&direction>0&&available.length>1
        ? (Math.max(0,last)+1+Math.floor(Math.random()*(available.length-1)))%available.length
        : last<0 ? (direction>0?0:available.length-1) : (last+direction+available.length)%available.length;
    const event=available[next];memoryId=event.id;
    map.place($('replay-point'),ordinal(event.date));
    const panel=$('memory');
    panel.querySelector('small').textContent=eventDate(event)+' · '+event.categories.map(key=>categories[key][0]).join('、');
    panel.querySelector('h3').textContent=event.title;panel.querySelector('p').textContent=event.description;
    panel.hidden=false; playState(autoplay);
}
$('filter').append(new Option('全部回忆','all'),new Option('历史上的今天','anniversary'),...Object.entries(categories).map(([key,[name]])=>new Option(name,key)));
$('play').onclick=()=>{
    if(replaying){resume=false;playState(false);}
    else {resume=true;advance(1,true);}
};
$('next').onclick=()=>{resume=false;advance(1);};
$('prev').onclick=()=>{resume=false;advance(-1);};
for(const key of ['filter','order','speed'])$(key).onchange=()=>interact();
document.addEventListener('visibilitychange',()=>{if(document.hidden)interact();});
setInterval(()=>{
    if(!state?.data||document.hidden)return;
    const current=todayIn(zone);
    if(today!==current){today=current;redraw();}
    if(!replaying&&resume&&state.data.autoplay&&!motion.matches&&!document.querySelector('dialog[open]')
        && Date.now()-pausedAt>11000&&queue().length) advance(1,true);
},1000);
new ResizeObserver(()=>{
    const width=$('map').clientWidth;
    if(width && width!==mapWidth){mapWidth=width;redraw();}
}).observe($('map'));

api('GET').then(value=>{
    state=value;zone=state.timezone;today=todayIn(zone);pausedAt=Date.now();
    $('initial').elements.birth.max=iso(today);
    if(state.data){$('board').hidden=false;refreshControls();redraw();}
    else $('setup').hidden=false;
    feedback();
}).catch(error=>feedback(error.message,true));
