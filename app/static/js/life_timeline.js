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
let replaying=false, resume=true, memoryId, pausedAt=0, playbackTimer, cardAnimation, hovering=false;
let mapWidth=0, pendingOriginal='', archiveLimit=30, sourcesOffset=0;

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
function ref(event) {
    return event.source ? state.references?.[event.source.kind+':'+event.source.id] : null;
}
function effectiveDate(event) {
    const date=event.date || ref(event)?.date;
    return date && date>=state.data.birth ? date : null;
}
function eventTitle(event) {return event.source && event.title==='已关联记录' ? ref(event)?.label || '来源已不可读取' : event.title;}
function elapsed() { return today-ordinal(state.data.birth); }
function fullRange() {
    const first=ordinal(state.data.birth);
    return [first,Math.max(first+state.data.total_days-1,today,...state.data.events.flatMap(event=>{const value=event.end||effectiveDate(event);return value?[ordinal(value)]:[];}))];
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
        const date=effectiveDate(event);
        if(!date) continue;
        const day=ordinal(date);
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
    map.place($('replay-point'),active && effectiveDate(active) ? ordinal(effectiveDate(active)):null);
    for(const node of document.querySelectorAll('[data-range]')) node.setAttribute('aria-pressed',String(node.dataset.range===range));
}
function refreshControls() {
    const selected=scheme();
    $('schemes').replaceChildren(...state.data.schemes.map(item=>{
        const node=button(item.name,()=>{
            interact();schemeId=item.id;highlight=null;
            if(range==='stage') range='full';
            refreshControls();redraw();refreshLists();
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
        $('setup').hidden=true;$('board').hidden=false;$('records').hidden=false;
        if(['stage','custom'].includes(range) && interval()[1]<interval()[0]) range='full';
        refreshControls();redraw();refreshLists();feedback('已保存。');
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
        if(data.events.some(item=>item.date&&item.date<data.birth) || data.schemes.some(item=>item.stages.some(stage=>stage.start<data.birth))){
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
    const date=effectiveDate(event);
    if(!date)return '日期待定';
    return {day:date,month:'约 '+date.slice(0,7),year:'约 '+date.slice(0,4),age:'约 '+event.time_label,stage:'约 '+event.time_label}[event.precision];
}
function entry(event, locateOnClick=false){
    const article=element('article','',{className:'tl-entry'}), copy=element('div','');
    const meta=eventDate(event)+' · '+event.categories.map(key=>categories[key][0]).join('、');
    copy.append(element('small',meta),element('h3',eventTitle(event)),element('p',event.description));
    if(event.people)copy.append(element('p','相关人物 · '+event.people));
    const reference=ref(event);
    if(reference) copy.append(element('a','查看来源 · '+reference.module,{href:reference.path}));
    else if(event.source) copy.append(element('p','来源已删除或无法访问。'));
    if(event.categories.includes('wish')) copy.append(element('p',
        {open:'尚未展开',realized:'已经实现',released:'不再追求'}[event.wish_state]||'尚未展开'));
    const actions=element('div','',{className:'tl-actions'});
    actions.append(button(locateOnClick?'查看':'编辑',()=>{
        if(!locateOnClick){editEvent(event);return;}
        openEntry(event);
    }));
    if(!locateOnClick){
        actions.append(button('删除',async()=>{
            if(!confirm('删除「'+eventTitle(event)+'」的时间轴条目？'))return;
            await replaceEvent(event.id,null);
        }));
        if(event.source) actions.append(button('解除来源',async()=>{
            if(!confirm('解除来源关联？你的标题和感悟会保留。'))return;
            await replaceEvent(event.id,{...event, source:null,
                title:event.title==='已关联记录'?'原来源已解除':event.title,
                date:effectiveDate(event)||iso(today)});
        }));
        if(event.original_text) {
            const original=element('details','');
            original.append(element('summary','原始输入'),element('p',event.original_text));
            copy.append(original);
        }
        const history=event.wish_history||[];
        if(history.length) {
            const versions=element('details','');
            versions.append(element('summary','心愿变更记录'),...history.map(item=>element('p',
                item.date+' · '+({open:'尚未展开',realized:'已经实现',released:'不再追求'}[item.state])+' · '+item.title+(item.target?' · '+item.target:''))));
            copy.append(versions);
        }
        const reflections=element('div','',{className:'tl-reflections'});
        for(const item of event.reflections||[]){
            reflections.append(element('small',item.date+' · '+item.age+' 岁'+(item.stage?' · '+item.stage:'')),element('p',item.text));
        }
        const form=element('form','',{hidden:true});
        const input=element('textarea','',{required:true,maxLength:1000,rows:3,ariaLabel:'补充感悟'});
        form.append(input,element('button','保存感悟',{type:'submit'}));
        form.onsubmit=async submit=>{
            submit.preventDefault();
            const text=input.value.trim();
            if(!text)return;
            const stage=stageAt(bounds(scheme()?.stages||[]),today)?.name||'';
            await replaceEvent(event.id,{...event,reflections:[...(event.reflections||[]),
                {text,date:iso(today),age:ageOn(state.data.birth,today),stage}]});
        };
        const write=button('现在的我想补充一句话',()=>{form.hidden=!form.hidden;if(!form.hidden)input.focus();});
        reflections.append(write,form);copy.append(reflections);
    }
    article.append(copy,actions);
    return article;
}
let undatedId;
async function replaceEvent(id, record) {
    const data=structuredClone(state.data);
    const index=data.events.findIndex(item=>item.id===id);
    if(index<0)return false;
    if(record)data.events[index]=record;else data.events.splice(index,1);
    if(!await save(data))return false;
    if(undatedId===id) undatedId=record?.id;
    showDay();$('event-form').hidden=true;
    return true;
}
function showDay(){
    const event=state.data.events.find(item=>item.id===undatedId);
    $('day-title').textContent=selectedDay===null?'日期待定':iso(selectedDay);
    $('day-info').textContent=selectedDay===null?'':describeDay(selectedDay);
    const list=$('day-events');list.replaceChildren();
    for(const item of (selectedDay===null ? event?[event]:[] : events.get(selectedDay)||[])) list.append(entry(item));
    if(!list.children.length && selectedDay!==null)list.append(element('p','这一天还没有记录。'));
}
function openDay(day) {
    interact();selectedDay=day;undatedId=null;showDay();$('event-form').hidden=true;$('new-event').hidden=day===null;
    if(!$('day-dialog').open) $('day-dialog').showModal();
}
function openEntry(event) {
    const date=effectiveDate(event);
    if(date){const day=ordinal(date);locate(day);openDay(day);}
    else {openDay(null);undatedId=event.id;showDay();}
}
function wishField(){
    $('wish-field').hidden=!$('event-categories').querySelector('input[value=wish]').checked;
}
function editEvent(event) {
    const f=$('event-form');
    eventId=event?.id;
    pendingOriginal=event?.original_text||'';
    for(const key of ['title','description','end','time_label','people'])f.elements[key].value=event?.[key]||'';
    f.elements.precision.value=event?.precision||'day';
    f.elements.date.value=event ? event.date||'' : selectedDay===null?'':iso(selectedDay);
    f.elements.wish_state.value=event?.wish_state||'open';
    f.elements.importance.value=event?.importance||3;
    f.elements.private.checked=event?.private??true;f.elements.replay.checked=event?.replay??false;
    for(const node of $('event-categories').querySelectorAll('input')) node.checked=(event?.categories || [selectedDay>today?'wish':'daily']).includes(node.value);
    wishField();
    f.hidden=false;f.elements.title.focus();
}
$('event-categories').append(...Object.entries(categories).map(([key,[name]])=>{
    const label=element('label',''), input=element('input','',{type:'checkbox',value:key});
    input.onchange=wishField;label.append(input,document.createTextNode(name));return label;
}));
$('new-event').onclick=()=>editEvent();
$('event-form').onsubmit=async event=>{
    event.preventDefault();
    const f=event.currentTarget, v=f.elements, data=structuredClone(state.data);
    const previous=data.events.find(item=>item.id===eventId);
    const record={...previous,id:eventId||crypto.randomUUID(),importance:Number(v.importance.value)};
    for(const key of ['title','description','date','precision','time_label','people']) record[key]=v[key].value.trim();
    record.date=record.date||null;record.end=v.end.value||null;record.private=v.private.checked;record.replay=v.replay.checked;
    record.original_text=pendingOriginal;
    record.categories=[...$('event-categories').querySelectorAll('input:checked')].map(input=>input.value);
    const wish=record.categories.includes('wish');
    record.wish_state=wish?v.wish_state.value:'open';
    if(!record.title||!record.categories.length||(!record.date&&!wish&&!record.source)
        ||(record.wish_state==='realized'&&(!record.date||ordinal(record.date)>today))
        ||(record.date&&record.date<data.birth)||(record.end&&(!record.date||record.end<record.date))
        || (['age','stage'].includes(record.precision)&&!record.time_label)){
        feedback('请检查标题、日期、时间说明和分类。',true);return;
    }
    if(record.date && ['month','year'].includes(record.precision)){
        const candidate=record.precision==='month'?record.date.slice(0,7)+'-01':record.date.slice(0,4)+'-01-01';
        record.date=candidate<data.birth?data.birth:candidate;
    }
    if(wish && (!previous || ['title','date','wish_state'].some(key=>record[key]!==previous[key]))){
        record.wish_history=[...(previous?.wish_history||[]),
            {date:iso(today),state:record.wish_state,target:record.date,title:record.title}].slice(-100);
    }
    if(previous) data.events[data.events.indexOf(previous)]=record;else data.events.push(record);
    if(await save(data)){
        const date=effectiveDate(record);selectedDay=date?ordinal(date):null;
        undatedId=date?null:record.id;showDay();f.hidden=true;
    }
};

function dayAt(event){
    const rect=$('canvas').getBoundingClientRect();
    return map.hit(event.clientX-rect.left,event.clientY-rect.top);
}
$('canvas').onpointermove=event=>{
    if(event.pointerType==='touch')return;
    const day=dayAt(event), tip=$('tooltip');
    if(day===null){hovering=false;tip.hidden=true;return;}
    hovering=true;interact(false);
    const items=events.get(day)||[];
    tip.textContent=iso(day)+'\n'+describeDay(day)+'\n'+(items.length ? items.length+' 条事件 · '+items.slice(0,3).map(eventTitle).join('、'):'暂无人生事件');
    tip.hidden=false;
    tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,event.clientX+13))+'px';
    tip.style.top=Math.max(8,Math.min(innerHeight-tip.offsetHeight-8,event.clientY+14))+'px';
};
$('canvas').onpointerleave=()=>{hovering=false;$('tooltip').hidden=true;pausedAt=Date.now();};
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
        const date=effectiveDate(event);
        if(!date)return false;
        const day=ordinal(date);
        if(!event.replay||event.private||!map.point(day))return false;
        if(filter==='anniversary')return day<today&&event.precision==='day'&&date.slice(5)===iso(today).slice(5);
        if(filter==='all')return day<=today&&(!event.categories.includes('wish')||event.wish_state==='realized');
        return event.categories.includes(filter) && (filter==='wish'||day<=today);
    }).sort((left,right)=>effectiveDate(left).localeCompare(effectiveDate(right))||left.id.localeCompare(right.id));
}
function playState(active) {
    replaying=active;clearTimeout(playbackTimer);
    $('play').textContent=active?'暂停':'播放';
    if(!active)cardAnimation?.cancel();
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
    map.place($('replay-point'),ordinal(effectiveDate(event)));
    const panel=$('memory');
    panel.querySelector('small').textContent=eventDate(event)+' · '+event.categories.map(key=>categories[key][0]).join('、');
    panel.querySelector('h3').textContent=eventTitle(event);panel.querySelector('p').textContent=event.description;
    panel.hidden=false; playState(autoplay);
    cardAnimation?.cancel();
    if(autoplay && state.data.animation && !motion.matches){
        cardAnimation=panel.animate([
            {opacity:0,offset:0},{opacity:1,offset:.13},
            {opacity:1,offset:.88},{opacity:0,offset:1},
        ], Number($('speed').value));
    }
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
    if(!replaying&&!hovering&&resume&&state.data.autoplay&&!motion.matches&&!document.querySelector('dialog[open]')
        && Date.now()-pausedAt>11000&&queue().length) advance(1,true);
},1000);
new ResizeObserver(()=>{
    const width=$('map').clientWidth;
    if(width && width!==mapWidth){mapWidth=width;redraw();}
}).observe($('map'));

api('GET').then(value=>{
    state=value;zone=state.timezone;today=todayIn(zone);pausedAt=Date.now();
    $('initial').elements.birth.max=iso(today);
    if(state.data){$('board').hidden=false;$('records').hidden=false;refreshControls();redraw();refreshLists();}
    else $('setup').hidden=false;
    feedback();
}).catch(error=>feedback(error.message,true));

function refreshLists() {
    const filter=$('archive-stage'), old=filter.value;
    const stages=scheme()?.stages||[];
    filter.replaceChildren(new Option('所有阶段',''),...stages.map(stage=>new Option(stage.name,stage.start)));
    filter.value=stages.some(stage=>stage.start===old)?old:'';
    renderArchive();
    const wishes=state.data.events.filter(event=>event.categories.includes('wish'));
    $('wish-list').replaceChildren(...wishes.map(event=>entry(event,true)));
    if(!wishes.length)$('wish-list').append(element('p','还没有未来心愿。'));
}

function renderArchive() {
    const query=$('search').value.trim().toLocaleLowerCase(), category=$('archive-category').value, year=$('archive-year').value;
    const stage=bounds(scheme()?.stages||[]).find(item=>item.start===$('archive-stage').value);
    const filtered=state.data.events.filter(event=>{
        const date=effectiveDate(event);
        const text=[eventTitle(event),event.description,event.people,event.original_text,
            ...(event.reflections||[]).map(item=>item.text)].join(' ').toLocaleLowerCase();
        return (!query||text.includes(query)) && (!category||event.categories.includes(category))
            && (!year||date?.slice(0,4)===year) && (!stage||date&&ordinal(date)>=stage.first&&ordinal(date)<=stage.last);
    }).sort((a,b)=>(effectiveDate(b)||'').localeCompare(effectiveDate(a)||''));
    $('archive-list').replaceChildren(...filtered.slice(0,archiveLimit).map(event=>entry(event,true)));
    if(!filtered.length)$('archive-list').append(element('p','没有符合条件的事件。'));
    $('archive-more').hidden=filtered.length<=archiveLimit;
}
$('archive-category').append(new Option('所有分类',''),...Object.entries(categories).map(([key,[name]])=>new Option(name,key)));
for(const key of ['search','archive-category','archive-year','archive-stage']){
    $(key).oninput=()=>{archiveLimit=30;renderArchive();};
}
$('archive-more').onclick=()=>{archiveLimit+=30;renderArchive();};
$('wish-add').onclick=()=>{
    openDay(null);editEvent();$('event-categories').querySelectorAll('input').forEach(input=>{input.checked=input.value==='wish';});
    wishField();
};

function draftEditor(text, suggestion) {
    openDay(today);editEvent();
    const f=$('event-form'), fields=f.elements;
    fields.description.value=text;pendingOriginal=text;
    if(!suggestion)return;
    fields.title.value=suggestion.title;
    fields.date.value=suggestion.date||'';
    fields.precision.value=suggestion.precision;
    for(const input of $('event-categories').querySelectorAll('input'))input.checked=suggestion.categories.includes(input.value);
    wishField();
}
$('draft-manual').onclick=()=>draftEditor($('draft-text').value.trim());
$('draft-form').onsubmit=async event=>{
    event.preventDefault();
    const text=$('draft-text').value.trim(), submit=event.submitter;
    if(!text){feedback('请先输入一段文字。',true);return;}
    interact();submit.disabled=true;
    feedback('正在调用灵石区生成可编辑草稿…');
    try {
        const suggestion=await api('POST',{text,request_id:crypto.randomUUID()},'/draft');
        draftEditor(text,suggestion);feedback('请核对标题、分类和日期，再保存。');
    } catch(error) {
        draftEditor(text,null);feedback(error.message,true);
    } finally {submit.disabled=false;}
};

async function sourcePage(offset) {
    const kind=$('source-kind').value;
    try {
        const response=await api('GET',undefined,'/sources/'+kind+'?offset='+offset);
        if(kind!==$('source-kind').value)return;
        const list=$('source-list');list.replaceChildren();
        for(const source of response.items){
            const node=element('article','',{className:'tl-entry'}), copy=element('div','');
            copy.append(element('h3',source.label),element('p',source.date||'日期待定'));
            const action=button('关联到时间轴',async()=>{
                if(state.data.events.some(event=>event.source?.id===source.id&&event.source.kind===kind)){
                    feedback('该来源已关联。');return;
                }
                const data=structuredClone(state.data);
                data.events.push({id:crypto.randomUUID(),title:'已关联记录',description:'',date:null,
                    categories:[source.category],source:{kind,id:source.id}});
                if(await save(data)){action.disabled=true;action.textContent='已关联';}
            });
            node.append(copy,action);list.append(node);
        }
        if(!response.items.length)list.append(element('p','这个功能区还没有可关联的记录。'));
        sourcesOffset=response.next;$('source-next').hidden=sourcesOffset===null;
    } catch(error) {feedback(error.message,true);}
}
$('source-load').onclick=()=>sourcePage(0);
$('source-next').onclick=()=>sourcePage(sourcesOffset);
$('source-kind').onchange=()=>{$('source-list').replaceChildren();$('source-next').hidden=true;};
