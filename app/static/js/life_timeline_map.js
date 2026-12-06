const DAY = 86400000;
export const ordinal = value => Date.parse(value + 'T00:00:00Z') / DAY;
export const iso = day => new Date(day * DAY).toISOString().slice(0, 10);

export function birthday(birth, age) {
    const [year, month, day] = birth.split('-').map(Number);
    const last = new Date(Date.UTC(year + age, month, 0)).getUTCDate();
    return Date.UTC(year + age, month - 1, Math.min(day, last)) / DAY;
}

export function ageOn(birth, day) {
    const years = Number(iso(day).slice(0, 4)) - Number(birth.slice(0, 4));
    return years - Number(day < birthday(birth, years));
}

export function todayIn(zone) {
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts();
    return ordinal(['year','month','day'].map(key => parts.find(part => part.type === key).value).join('-'));
}

export const palette = ['#97bfad','#82a8cb','#b1a2cb','#d2a384','#d8bd7e','#bd96b8','#81b7c2','#96afa4','#b4a1ad'];
export const categories = {
    highlight:['人生高光','#e3c575'], insight:['重要人生感悟','#c5abe8'], turn:['人生转折','#9bbce7'],
    people:['珍贵的人','#e2a8b6'], daily:['闪光的日常','#efd29b'], growth:['困境与成长','#93cebf'], wish:['未来心愿','#f1cf80'],
};

export function ageStages(birth) {
    const limits = [0,6,13,19,26,31,36,41,51,66,81];
    return limits.map((age,i) => ({
        name:i === limits.length-1 ? age+'岁及以后' : age+'–'+(limits[i+1]-1)+'岁',
        start:iso(birthday(birth,age)), end:i === limits.length-1 ? null : iso(birthday(birth,limits[i+1])-1), color:palette[i%palette.length],
    }));
}

export const stageAt = (stages, day) => stages.find(stage => day >= stage.first && day <= stage.last);
export const bounds = stages => stages.map(stage => ({...stage, first:ordinal(stage.start), last:stage.end ? ordinal(stage.end) : Infinity}));
export function outline(ctx, rows, tail, cols, stride, pad) {
    if (!rows && !tail) return;
    const right = pad+cols*stride, base=pad+rows*stride, tip=pad+tail*stride;
    ctx.beginPath();
    ctx.moveTo(pad,pad);
    ctx.lineTo(rows ? right : tip,pad);
    if (rows) {
        ctx.lineTo(right,base);
        if(tail) ctx.lineTo(tip,base);
    }
    if(tail) ctx.lineTo(tip,base+stride);
    ctx.lineTo(pad,base+(tail?stride:0));
    ctx.closePath();
    ctx.strokeStyle='#939da9';
    ctx.lineWidth=.8;
    ctx.stroke();
}

export class LifeMap {
    constructor(canvas) { this.canvas=canvas; }
    draw({first,last,today,stages,events,highlight,full}) {
        this.first=first; this.count=last-first+1; this.pad=12;
        const width=this.canvas.parentElement.clientWidth;
        const usable=Math.max(1,width-2*this.pad);
        const preferred=full ? Math.floor(usable/(width<620?3.6:4.3)) :
            Math.min(Math.floor(usable/11),Math.max(8,Math.ceil(Math.sqrt(this.count*2.1))));
        this.cols=Math.max(1,Math.min(this.count,preferred));
        this.stride=usable/this.cols;
        const height=Math.ceil(this.count/this.cols)*this.stride+2*this.pad;
        const scale=Math.min(devicePixelRatio,2,8000/height);
        this.canvas.width=Math.max(1,Math.round(width*scale));
        this.canvas.height=Math.max(1,Math.round(height*scale));
        this.canvas.style.height=height+'px';
        this.canvas.dataset.days=this.count;
        const ctx=this.canvas.getContext('2d');
        ctx.setTransform(scale,0,0,scale,0,0);
        const paths=new Map(), radius=Math.min(4.1,Math.max(.72,this.stride*.24));
        let index=0;
        for(let cell=0;cell<this.count;cell++){
            const day=first+cell;
            while(index<stages.length && stages[index].last<day) index++;
            const stage=stages[index]?.first<=day?stages[index]:null;
            const alpha=(day<today ? .87 : stage ? .33 : .40)*(highlight && stage?.start!==highlight.start ? .24 : 1);
            const key=(stage?.color || (day<today ? '#dfe6f0':'#687180'))+Math.round(alpha*255).toString(16).padStart(2,'0');
            if(!paths.has(key)) paths.set(key,new Path2D());
            const path=paths.get(key), point=this.point(day);
            path.moveTo(point.x+radius,point.y);
            path.arc(point.x,point.y,radius,0,Math.PI*2);
        }
        for(const [color,path] of paths){ctx.fillStyle=color;ctx.fill(path);}
        const passed=Math.max(0,Math.min(this.count,today-first));
        outline(ctx,Math.floor(passed/this.cols),passed%this.cols,this.cols,this.stride,this.pad);
        for (const [day,items] of events) {
            const point=this.point(day);
            if(!point) continue;
            const tags=[...new Set(items.flatMap(event=>event.categories.map(tag=>
                tag==='wish' && event.wish_state==='realized'?'highlight':tag)))];
            tags.forEach((tag,index)=>{
                const color=categories[tag][1], r=Math.max(1.55,Math.min(6,this.stride*.34));
                ctx.beginPath();
                ctx.arc(point.x,point.y,r,index*2*Math.PI/tags.length,(index+1)*2*Math.PI/tags.length);
                ctx.strokeStyle=color;ctx.lineWidth=1.15;ctx.stroke();
                if(tags.length===1 && tag==='highlight'){
                    ctx.beginPath();ctx.arc(point.x,point.y,r*.5,0,2*Math.PI);
                    ctx.fillStyle=color;ctx.fill();
                }
            });
        }
    }
    point(day) {
        if(day===null || day===undefined) return null;
        const i=day-this.first;
        if(i<0 || i>=this.count || !Number.isFinite(i)) return null;
        return {x:this.pad+(i%this.cols+.5)*this.stride,y:this.pad+(Math.floor(i/this.cols)+.5)*this.stride};
    }
    hit(x,y) {
        const c=Math.floor((x-this.pad)/this.stride), r=Math.floor((y-this.pad)/this.stride);
        if(c<0 || c>=this.cols || r<0 || r*this.cols+c>=this.count) return null;
        return this.first+r*this.cols+c;
    }
    place(element, day) {
        const point=this.point(day);
        element.hidden=!point;
        if(point){element.style.left=point.x+'px';element.style.top=point.y+'px';}
    }
}
