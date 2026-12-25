"use strict";
const $=(id)=>document.getElementById(id);
const main=$("main");
const state={settings:null,user:null,period:"month",periodCompare:null,view:"dashboard",options:null,filters:{},page:1,sort:"dispatch_datetime",direction:"desc",trip:"",driver:"",compare:"",stopThreshold:5,route:null};
const paths={dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',list:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h10M7 17h6"/>',chart:'<path d="M3 3v18h18M7 16V9m5 7V5m5 11v-5"/>',alert:'<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v4m0 3h.01"/>',map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',users:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m4 10v-3a5 5 0 0 0-3-4"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 4 16 4 16 0V5M4 12v7c0 4 16 4 16 0v-7"/>',file:'<path d="M5 3h10l4 4v14H5zM14 3v6h5M8 13h8m-8 4h8"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',truck:'<path d="M3 5h12v13H3zM15 10h4l3 4v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',download:'<path d="M12 3v11m-4-4 4 4 4-4M4 17v4h16v-4"/>'};
const icon=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.file)+'</svg>';
document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc=(x)=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const caps=(x)=>String(x??"").replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase());
const num=(x,d=0)=>x===null||x===undefined?"—":Number(x).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(x,d=2)=>x===null||x===undefined?"—":num(x,d)+"%";
const min=(x)=>x===null?"—":num(x,2)+" min";
const qs=(p)=>new URLSearchParams(Object.entries(p).filter(([k,v])=>v!==""&&v!==undefined&&v!==null)).toString();
const url=(path,params=state.filters)=>path+(qs(params)?"?"+qs(params):"");
async function api(path,params){const res=await fetch(params?url(path,params):path);if(!res.ok){if(res.status===401&&state.user){lockWorkspace();toast("Session expired. Please sign in again.")}let msg="Request failed";try{msg=(await res.json()).detail||msg}catch{}throw new Error(msg)}return res.json()}
let toastTimer;
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("visible"),5500)}
function head(title,desc,actions=""){return '<div class="page-head"><div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div><div class="actions">'+actions+'</div></div>'}
const btn=(text,action,cls="secondary")=>'<button class="btn '+cls+'" data-action="'+action+'">'+esc(text)+'</button>';
const link=(text,href,cls="")=>'<a class="btn '+cls+'" href="'+esc(href)+'">'+esc(text)+'</a>';
const panel=(title,desc,body,extra="")=>'<section class="panel"><div class="panel-header"><div><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p></div>'+extra+'</div>'+body+'</section>';
const pill=(label,type)=>'<span class="pill '+type+'">'+esc(label)+'</span>';
const punctual=(label)=>pill(label,label==="On time"?"good":"bad");
function field(name,label,opts){return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label><select id="f-'+name+'" name="'+name+'"><option value="">All</option>'+opts.map(o=>{const value=typeof o==="string"?o:o.value,text=typeof o==="string"?caps(o):o.label;return '<option value="'+esc(value)+'" '+(state.filters[name]===value?"selected":"")+'>'+esc(text)+'</option>'}).join("")+'</select></div>'}
function filterBar(search=false){
 const o=state.options,f=state.filters;
 return '<form class="panel filters" id="filterForm">'+(search?'<div class="field"><label for="f-q">Delivery ID</label><input id="f-q" name="q" placeholder="DLV-000001" value="'+esc(f.q||"")+'"></div>':'')+
 '<div class="field"><label for="f-start">From (UTC)</label><input type="date" id="f-start" name="start" value="'+esc(f.start||"")+'"></div><div class="field"><label for="f-end">To (UTC)</label><input type="date" id="f-end" name="end" value="'+esc(f.end||"")+'"></div>'+
 field("vehicle","Vehicle",o.vehicle)+field("traffic","Traffic",o.traffic)+field("weather","Weather",o.weather)+field("density","Area",o.density)+field("punctuality","Punctuality",[{value:"on_time",label:"On time"},{value:"late",label:"Late"}])+field("duration","Duration group",["short","normal","long"])+
 '<div class="filter-actions"><button class="btn" type="submit">Apply</button>'+btn("Reset","reset-filters")+'</div></form>';
}
function metric(label,value,sub,ic,cls=""){return '<div class="metric '+cls+'"><div class="symbol">'+icon(ic)+'</div><div class="label">'+esc(label)+'</div><div class="value">'+esc(value)+'</div><div class="sub">'+esc(sub)+'</div></div>'}
function metrics(m){return '<div class="metric-grid">'+metric("Total deliveries",num(m.total),"Records in selected period","truck")+metric("On-time delivery",pct(m.on_time_rate),num(m.on_time)+" on time","check","good")+metric("Late deliveries",num(m.late),m.total?pct(m.late/m.total*100)+" of selected records":"No records","alert","bad")+metric("Average duration",min(m.avg_duration),"Average distance: "+num(m.avg_distance,2)+" km","clock")+'</div>'}
function groupedBars(rows,label="on_time_rate",formatter=pct,max=100){if(!rows.length)return '<div class="empty">No matching records</div>';
 return rows.map(r=>{let v=r[label];let n=v===null?0:Math.max(0,Math.min(100,v/max*100));let cls=label==="on_time_rate"?(v<60?"bad":v<settings().risk_rate?"warn":"good"):"";return '<div class="bar-row"><span title="'+esc(r.label)+'">'+esc(caps(r.label))+'</span><div class="track"><div class="fill '+cls+'" style="width:'+n+'%"></div></div><strong>'+esc(formatter(v))+'</strong></div>'}).join("")}
function trend(rows){if(!rows.length)return '<div class="empty">No matching records</div>';const visible=rows.length>18?rows.slice(-18):rows;const max=Math.max(1,...visible.map(r=>r.total));const ceiling=Math.ceil(max/1000)*1000||max;return '<div class="legend"><span class="key"><i></i>On time</span><span class="key"><i class="late"></i>Late</span></div><div class="trend"><div class="y-axis">'+[1,.75,.5,.25,0].map(x=>'<span>'+num(ceiling*x)+'</span>').join("")+'</div><div class="bars-area">'+visible.map(r=>'<div class="bar-group" title="'+esc(r.label)+': '+num(r.total)+' deliveries"><div class="bar-stack" style="height:'+r.total/ceiling*100+'%"><div class="late" style="height:'+r.late/r.total*100+'%"></div><div class="on" style="height:'+r.on_time/r.total*100+'%"></div></div><div class="bar-label">'+esc(r.label.length===7?r.label.slice(5)+"/"+r.label.slice(2,4):r.label.slice(-5))+'</div></div>').join("")+'</div></div>'}
function donut(m){return m.total?'<div class="ratio"><div class="donut" style="--angle:'+m.on_time/m.total*100+'%"><div class="donut-core"><strong>'+pct(m.on_time_rate)+'</strong><span>On time</span></div></div><div class="ratio-items"><div><span class="key"><i style="background:#ffcf00"></i>On time</span><strong>'+num(m.on_time)+'</strong></div><div><span class="key"><i class="late"></i>Late</span><strong>'+num(m.late)+'</strong></div></div></div>':'<div class="empty">No matching deliveries</div>'}
function alerts(s){const issues=[];for(const [key,title] of [["traffic_level","Traffic"],["weather","Weather"],["vehicle_type","Vehicle"],["urban_density","Area"]]){const r=[...s.groups[key]].filter(x=>x.total>=settings().risk_sample).sort((a,b)=>(a.on_time_rate??100)-(b.on_time_rate??100))[0];if(r&&r.total>=settings().risk_sample&&r.on_time_rate<settings().risk_rate)issues.push({title:title+": "+caps(r.label),text:pct(r.on_time_rate)+" on time across "+num(r.total)+" records. Review capacity, scheduling and route conditions for this group."})}return issues.length?issues.map(x=>'<div class="alert-row"><div class="alert-icon">'+icon("alert")+'</div><div><strong>'+esc(x.title)+'</strong><p>'+esc(x.text)+'</p></div></div>').join(""):'<div class="empty">No qualifying group below the configured review threshold.</div>'}
function table(headers,rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>'}
function row(cells){return '<tr>'+cells.map(c=>'<td>'+c+'</td>').join("")+'</tr>'}
function groupTable(rows){return rows.length?table(["Segment","Deliveries","On-time rate","Late","Avg. duration","Avg. distance"],rows.map(r=>row([esc(caps(r.label)),num(r.total),pill(pct(r.on_time_rate),r.on_time_rate>=settings().risk_rate?"good":"warn"),num(r.late),min(r.avg_duration),num(r.avg_distance,2)+" km"]))):'<div class="empty">No matching records</div>'}
async function dashboard(){
 const s=await api("/api/summary",state.filters),m=s.metrics;
 return uploadGuide()+head("Operations overview","Delivery performance and operational exceptions across your imported dataset.",link("Export KPI",url("/api/export/kpi")))+filterBar()+metrics(m)+
 '<div class="grid-2">'+panel("Delivery volume","Monthly on-time and late records",trend(s.groups.month),pill("Monthly","info"))+panel("Delivery punctuality","Actual duration vs. promised time",donut(m))+'</div>'+
 '<div class="grid-2 equal">'+panel("On-time by traffic level","Percentage of records meeting the promised time",groupedBars(s.groups.traffic_level),btn("View analysis","go-analytics","link"))+panel("Operational review","Segments below the configured threshold",alerts(s),btn("View insights","go-risk","link"))+'</div>'+
 panel("Vehicle performance","Compare delivery outcomes by vehicle category",groupTable(s.groups.vehicle_type),btn("View deliveries","go-deliveries","link"));
}
async function deliveries(){
 const d=await api("/api/deliveries",{...state.filters,page:state.page,limit:25,sort:state.sort,direction:state.direction});
 const rows=d.rows.map(r=>row(['<button class="btn link" data-delivery="'+esc(r.delivery_id)+'">'+esc(r.delivery_id)+'</button>',esc(r.dispatch_datetime.slice(0,16).replace("T"," ")),esc(r.hub_name||"—"),esc(r.driver_id||"—"),esc(caps(r.vehicle_type)),num(r.distance_km,2),esc(caps(r.traffic_level)),esc(caps(r.weather)),num(r.promised_minutes,2),num(r.delivery_duration_minutes,2),punctual(r.punctuality),'<span class="'+(r.variance_minutes>0?"var-late":"var-ontime")+'">'+(r.variance_minutes>0?"+":"")+num(r.variance_minutes,2)+'</span>']));
 const pages=Math.max(1,Math.ceil(d.total/25));
 return head("Delivery records","Search, filter, inspect, sort and export the source records.",link("Export filtered CSV",url("/api/export/deliveries")))+filterBar(true)+
 '<section class="panel"><div class="table-tools"><strong>'+num(d.total)+' records</strong><div class="actions"><div class="field"><label for="sort">Sort by</label><select id="sort">'+[["dispatch_datetime","Dispatch time"],["delivery_id","Delivery ID"],["distance_km","Distance"],["delivery_duration_minutes","Duration"],["variance_minutes","Delay / variance"]].map(([v,l])=>'<option value="'+v+'" '+(state.sort===v?"selected":"")+'>'+l+'</option>').join("")+'</select></div><div class="field"><label for="direction">Order</label><select id="direction"><option value="desc" '+(state.direction==="desc"?"selected":"")+'>Descending</option><option value="asc" '+(state.direction==="asc"?"selected":"")+'>Ascending</option></select></div></div></div>'+
 (rows.length?table(["Delivery ID","Dispatch (UTC)","Hub","Driver","Vehicle","Distance km","Traffic","Weather","Promised min","Actual min","Punctuality","Variance min"],rows):'<div class="empty">No deliveries match the selected filters.</div>')+
 '<div class="pagination"><span>Page '+state.page+' of '+pages+'</span><div><button class="btn small secondary" data-action="prev" '+(state.page<=1?"disabled":"")+'>Previous</button><button class="btn small secondary" data-action="next" '+(state.page>=pages?"disabled":"")+'>Next</button></div></div></section>';
}
async function analytics(){const s=await api("/api/summary",state.filters),m=s.metrics;
 return head("Performance analysis","Compare operational segments using the same punctuality and duration definitions.",link("Export KPI",url("/api/export/kpi")))+filterBar()+metrics(m)+
 '<div class="grid-2 equal">'+panel("Traffic","On-time delivery rate by traffic level",groupedBars(s.groups.traffic_level))+panel("Weather","On-time delivery rate by condition",groupedBars(s.groups.weather))+'</div>'+
 '<div class="grid-2 equal">'+panel("Area type","On-time delivery rate by urban density",groupedBars(s.groups.urban_density))+panel("Vehicle type","On-time delivery rate by vehicle category",groupedBars(s.groups.vehicle_type))+'</div>'+
 '<div class="grid-2 equal">'+panel("Dispatch hour","Punctuality by dispatch hour (UTC)",groupedBars(s.groups.hour))+panel("Delivery duration range","Summary for selected deliveries",'<div class="details-grid">'+detailItem("Minimum",min(m.min_duration))+detailItem("Maximum",min(m.max_duration))+detailItem("Mean",min(m.avg_duration))+detailItem("Late-only mean delay",min(m.avg_delay))+detailItem("Total recorded distance",num(m.total_distance,2)+" km")+detailItem("Avg. recorded distance",num(m.avg_distance,2)+" km")+'</div><p class="mini-note">Distance comes from the source dataset, not GPS calculations. Segment comparisons are descriptive and do not establish causality.</p>')+'</div>'+
 advancedAnalysis(s);
}
async function risk(){
 const s=await api("/api/summary",state.filters);
 const candidates=["traffic_level","weather","vehicle_type","urban_density","hour"].flatMap(k=>s.groups[k].map(x=>({...x,segment:k}))).filter(x=>x.total>=settings().risk_sample&&x.on_time_rate<settings().risk_rate).sort((a,b)=>a.on_time_rate-b.on_time_rate).slice(0,12);
 return head("Delivery risk insights","Historical patterns to guide investigation; not a predictive model or proof of cause.",link("Export late records",url("/api/export/deliveries",{...state.filters,punctuality:"late"})))+filterBar()+
 '<div class="banner info"><strong>Decision support:</strong> review segments with low punctuality. Rates describe historical association only; differences in distance, load and service commitments may affect comparisons.</div>'+
 '<div class="metric-grid">'+metric("Late deliveries",num(s.metrics.late),"Selected historical records","alert","bad")+metric("Late-only mean delay",min(s.metrics.avg_delay),"Actual duration above promise","clock")+metric("On-time rate",pct(s.metrics.on_time_rate),"All selected records","check","good")+metric("Review threshold",pct(settings().risk_rate,2),"Configured review target","chart")+'</div>'+
 '<div class="grid-2">'+panel("Segments requiring review","Lowest on-time rate among qualifying segments",candidates.length?table(["Segment","Condition","Records","Late","On time"],candidates.map(r=>row([esc(caps(r.segment)),esc(caps(r.label)),num(r.total),num(r.late),pill(pct(r.on_time_rate),r.on_time_rate<settings().risk_rate?"warn":"good")]))):'<div class="empty">Not enough records</div>')+panel("Recommended investigation","Rule-based prompts, not automatic decisions",alerts(s))+'</div>';
}
const detailItem=(l,v)=>'<div class="detail-item"><small>'+esc(l)+'</small><strong>'+esc(v??"—")+'</strong></div>';
async function showDelivery(id){try{const d=await api("/api/deliveries/"+encodeURIComponent(id));const pairs=[["Dispatch (UTC)",d.dispatch_datetime],["Punctuality",d.punctuality],["Vehicle",caps(d.vehicle_type)],["Distance",num(d.distance_km,2)+" km"],["Actual duration",min(d.delivery_duration_minutes)],["Promised duration",min(d.promised_minutes)],["Traffic",caps(d.traffic_level)],["Weather",caps(d.weather)],["Package weight",num(d.package_weight_kg,2)+" kg"],["Warehouse load",pct(d.warehouse_load_pct)],["Driver experience",num(d.driver_experience_months)+" months"],["Area",caps(d.urban_density)],["Calculated arrival",d.estimated_arrival],["Calculated deadline",d.estimated_deadline],["Stop sequence",d.stop_sequence],["Variance",min(d.variance_minutes)]];
 if(d.trip_id)pairs.push(["Trip ID",d.trip_id],["Driver ID",d.driver_id],["Vehicle ID",d.vehicle_id],["Hub",d.hub_name],["Delivery status",caps(d.delivery_status)],["Origin",d.origin_lat+", "+d.origin_lon],["Destination",d.dest_lat+", "+d.dest_lon],["GPS end",d.gps_end_datetime],["Reported GPS points",num(d.gps_point_count)],["Avg. GPS speed",num(d.gps_avg_speed_kmh,2)+" km/h"]);
 $("detailBody").innerHTML='<h2>'+esc(d.delivery_id)+'</h2><p>Source delivery record. Arrival and deadline are derived from dispatch time; they are not independently observed timestamps.</p><div class="details-grid">'+pairs.map(([k,v])=>detailItem(k,v)).join("")+'</div>'+(d.trip_id?'<button class="btn" data-sim="'+esc(d.delivery_id)+'">Open GPS route</button>':'<p>This delivery has no GPS data.</p>');$("detail").showModal()}catch(e){toast(e.message)}}
const pager=(total,page,size)=>'<div class="pagination"><span>Page '+page+' of '+Math.max(1,Math.ceil(total/size))+'</span><div><button class="btn small secondary" data-gps-page="'+(page-1)+'" '+(page<=1?"disabled":"")+'>Previous</button><button class="btn small secondary" data-gps-page="'+(page+1)+'" '+(page*size>=total?"disabled":"")+'>Next</button></div></div>';
const options=(values,current,all)=>'<option value="">'+all+'</option>'+values.map(v=>'<option value="'+esc(v)+'" '+(current===v?"selected":"")+'>'+esc(v)+'</option>').join("");
const gpsQuery=()=>({driver:state.driver,hub:state.hub||"",punctuality:state.gpsStatus||"",q:state.gpsSearch||"",page:state.gpsPage||1,limit:50});
async function gps(){
 const drivers=await api("/api/gps/drivers");
 const tr=await api("/api/gps/trips",gpsQuery());if(!state.trip)state.trip=tr.rows[0]?.delivery_id||"";
 const field=(label,control)=>'<div class="field"><label>'+label+'</label>'+control+'</div>';
 return head("GPS route inspection","Routes, timestamps and speeds as supplied by the imported file.")+
 '<div class="map-grid"><section class="panel"><div class="panel-header"><div><h2>Delivery routes</h2><p>'+num(tr.summary.trips)+' matching deliveries</p></div></div>'+
 field("Delivery ID",'<input id="gpsSearch" placeholder="DLV-000001" value="'+esc(state.gpsSearch||"")+'">')+
 field("Hub",'<select id="gpsHub">'+options(tr.hubs,state.hub,"All hubs")+'</select>')+
 field("Driver",'<select id="simDriver">'+options(drivers.rows.map(r=>r.driver_id),state.driver,"All drivers")+'</select>')+
 field("Punctuality",'<select id="gpsStatus"><option value="">All</option><option value="on_time" '+(state.gpsStatus==="on_time"?"selected":"")+'>On time</option><option value="late" '+(state.gpsStatus==="late"?"selected":"")+'>Late</option></select>')+
 '<div class="route-list">'+(tr.rows.length?tr.rows.map(r=>'<button class="route-item '+(r.delivery_id===state.trip?"active":"")+'" data-trip="'+esc(r.delivery_id)+'"><div class="data"><strong>'+esc(r.delivery_id)+'</strong><small>'+esc(r.hub_name)+' · '+esc(r.driver_id)+' · '+esc(r.dispatch_datetime.slice(0,10))+'</small></div>'+punctual(r.punctuality)+'</button>').join(""):'<div class="empty">No matching deliveries</div>')+'</div>'+pager(tr.summary.trips,tr.page,50)+
 '</section><section class="panel"><div class="panel-header"><div><h2>Recorded route preview</h2><p>Street map (OpenStreetMap, needs Internet). Road route is estimated.</p></div></div><div class="map-controls"><button class="btn small secondary" data-action="reset-map">Reset view</button><label class="switch">Stop threshold (min) <input id="stopThreshold" class="stop-input" type="number" min="1" max="120" step="0.1" value="'+state.stopThreshold+'"></label></div><div id="tripDetail">'+(state.trip?'<div class="loading"><span class="spinner"></span>Loading route…</div>':'<div class="empty">The active dataset has no GPS data. Import a file with GPS columns.</div>')+'</div></section></div>';
}
async function drawTrip(){
 if(state.view!=="gps"||!state.trip)return;
 try{const d=await api("/api/gps/trips/"+encodeURIComponent(state.trip),{stop_threshold:state.stopThreshold});
 if(state.view!=="gps"||d.delivery_id!==state.trip||!$("tripDetail"))return;state.route=d;
 $("tripDetail").innerHTML='<div class="route-preview"><canvas id="routeCanvas" aria-label="Schematic GPS route"></canvas></div><div class="legend" style="margin:12px 0"><span class="key"><i style="background:#ffcf00"></i>GPS trace</span><span class="key"><i style="background:#22c55e"></i>Start</span><span class="key"><i style="background:#f87171"></i>End</span><span class="key"><i style="background:#fb923c"></i>Long stop</span></div><div class="map-stats"><div class="map-stat">GPS distance<strong>'+num(d.gps_distance_km,2)+' km</strong></div><div class="map-stat">GPS points<strong>'+num(d.point_count)+'</strong></div><div class="map-stat">Long stops<strong>'+d.stops.length+'</strong></div><div class="map-stat">Duration<strong>'+min(d.delivery_duration_minutes)+'</strong></div><div class="map-stat">Source distance<strong>'+num(d.distance_km,2)+' km</strong></div><div class="map-stat">Distance variance<strong>'+pct(d.distance_variance_pct)+'</strong></div></div><div class="mini-note">'+esc(d.trip_id)+' · '+esc(d.driver_id)+' · '+esc(d.vehicle_id)+' · '+esc(d.delivery_id)+'</div><h3 class="subheading">Detected stationary intervals</h3>'+(d.stops.length?table(["Start (UTC)","Duration","Latitude","Longitude"],d.stops.map(s=>row([esc(s.start.slice(0,19).replace("T"," ")),min(s.minutes),num(s.latitude,7),num(s.longitude,7)]))):'<p class="mini-note">No stationary interval reaches the configured threshold.</p>')+'<details><summary class="subheading">View GPS point log</summary>'+table(["Timestamp (UTC)","Latitude","Longitude","Speed (km/h)"],d.points.map(p=>row([esc(p.timestamp.replace("T"," ").slice(0,19)),num(p.latitude,7),num(p.longitude,7),num(p.speed,2)])))+'</details>';
 renderCanvas(d);
 }catch(e){toast(e.message)}
}
let streetMap=null;
const roadCache={};let lastRoadRequest=0;
// Estimated road route between origin and destination; NOT the recorded trace.
async function roadRoute(d){
 if(!roadCache[d.delivery_id]){
  const wait=Math.max(0,lastRoadRequest+1100-Date.now());lastRoadRequest=Date.now()+wait;if(wait)await new Promise(r=>setTimeout(r,wait));
  const profile=d.vehicle_type==="bike"?"routed-bike":"routed-car";
  const ends=d.origin_lon+","+d.origin_lat+";"+d.dest_lon+","+d.dest_lat;
  const res=await fetch("https://routing.openstreetmap.de/"+profile+"/route/v1/driving/"+ends+"?overview=full&geometries=geojson");
  const body=await res.json();if(!res.ok||!body.routes?.length)throw new Error("No road route");
  roadCache[d.delivery_id]={path:body.routes[0].geometry.coordinates.map(([lon,lat])=>[lat,lon]),km:body.routes[0].distance/1000};
 }
 return roadCache[d.delivery_id];
}
// Display only: put each GPS point on the road route at the same fraction of travelled distance.
function snapToRoute(points,path){
 const len=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos(a[0]*Math.PI/180));
 const sums=line=>line.reduce((acc,x,i)=>{acc.push(i?acc[i-1]+len(line[i-1],x):0);return acc},[]);
 const own=sums(points),road=sums(path),ownTotal=own[own.length-1],roadTotal=road[road.length-1];
 return points.map((_,i)=>{
  const target=(ownTotal?own[i]/ownTotal:0)*roadTotal;let j=1;while(j<path.length-1&&road[j]<target)j++;
  const a=path[j-1]||path[0],b=path[j]||path[0],seg=road[j]-road[j-1],t=seg?Math.min(1,Math.max(0,(target-road[j-1])/seg)):0;
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 });
}
function renderStreetMap(d){
 const box=document.querySelector("#tripDetail .route-preview");if(!box||!d?.points?.length)return;
 if(streetMap){streetMap.remove();streetMap=null}
 box.innerHTML="";const el=document.createElement("div");el.style.cssText="height:460px;width:100%;position:relative;z-index:0";box.style.height="auto";box.appendChild(el);
 const path=d.points.map(p=>[p.latitude,p.longitude]);
 streetMap=L.map(el);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(streetMap);
 const line=L.polyline(path,{color:"#6b7280",weight:2,dashArray:"6 6"}).addTo(streetMap);
 const map=streetMap,note=document.createElement("p");note.className="mini-note";note.textContent="Finding a road route…";box.appendChild(note);
 roadRoute(d).then(r=>{if(map!==streetMap)return;const road=L.polyline(r.path,{color:"#2563eb",weight:5}).addTo(map);map.fitBounds(road.getBounds(),{padding:[40,40]});
  const at=snapToRoute(path,r.path);line.remove();
  dots.forEach((m,i)=>m.setLatLng(at[i]).bringToFront());start.setLatLng(at[0]).bringToFront();end.setLatLng(at[at.length-1]).bringToFront();
  stops.forEach((m,i)=>{const x=d.stops[i];let best=0,min=Infinity;path.forEach((q,k)=>{const v=Math.hypot(q[0]-x.latitude,q[1]-x.longitude);if(v<min){min=v;best=k}});m.setLatLng(at[best]).bringToFront()});note.textContent="Blue: estimated road route from origin to destination ("+num(r.km,2)+" km), not the path actually driven. Dots: GPS points aligned to this route for display; GPS distance uses the original coordinates."}).catch(()=>{if(map===streetMap)note.textContent="Road routing unavailable. Showing straight lines between GPS points."});
 const dot=(at,color,text,r=8)=>L.circleMarker(at,{radius:r,color:"#111",weight:2,fillColor:color,fillOpacity:1}).bindTooltip(text).addTo(streetMap);
 const dots=d.points.map(p=>dot([p.latitude,p.longitude],"#ffcf00",esc(p.timestamp.slice(11,19))+" UTC · "+num(p.speed,2)+" km/h",4));
 const start=dot(path[0],"#22c55e","START"),end=dot(path[path.length-1],"#ef4444","END");
 const stops=d.stops.map(x=>dot([x.latitude,x.longitude],"#fb923c",x.minutes+" min"));
 streetMap.fitBounds(line.getBounds(),{padding:[40,40]});
}
function renderCanvas(d){
 if(window.L){renderStreetMap(d);return}
 const canvas=$("routeCanvas");if(!canvas||!d||!d.points||!d.points.length)return;const scale=window.devicePixelRatio||1,w=canvas.clientWidth||600,h=350;canvas.width=w*scale;canvas.height=h*scale;const ctx=canvas.getContext("2d");ctx.scale(scale,scale);ctx.fillStyle="#101014";ctx.fillRect(0,0,w,h);
 const p=d.points,lats=p.map(x=>x.latitude),lons=p.map(x=>x.longitude);const xlo=Math.min(...lons),xhi=Math.max(...lons),ylo=Math.min(...lats),yhi=Math.max(...lats);const cx=(xlo+xhi)/2,cy=(ylo+yhi)/2;
 const zoom=Math.min((w-100)/Math.max(.0001,xhi-xlo),(h-100)/Math.max(.0001,yhi-ylo));
 const project=(a)=>[w/2+(a.longitude-cx)*zoom,h/2-(a.latitude-cy)*zoom];ctx.lineWidth=1;ctx.strokeStyle="#23232f";ctx.fillStyle="#8b8b9c";ctx.font="10px 'JetBrains Mono', ui-monospace, monospace";for(let i=40;i<w;i+=70){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke();ctx.fillText((cx+(i-w/2)/zoom).toFixed(3)+"°E",i+3,h-8)}for(let i=30;i<h;i+=60){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke();ctx.fillText((cy-(i-h/2)/zoom).toFixed(3)+"°N",4,i-4)}
 ctx.strokeStyle="rgba(255,207,0,0.22)";ctx.lineWidth=9;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();p.forEach((a,i)=>{const [x,y]=project(a);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();ctx.strokeStyle="#ffcf00";ctx.lineWidth=3.5;ctx.stroke();
 p.forEach(a=>{const [x,y]=project(a);ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fillStyle="#101014";ctx.fill();ctx.strokeStyle="#ffcf00";ctx.lineWidth=1.8;ctx.stroke()});
 function marker(a,color,label){const [x,y]=project(a);ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#0a0a0c";ctx.lineWidth=2.2;ctx.stroke();ctx.fillStyle="#f7f7f9";ctx.font="bold 11px 'Plus Jakarta Sans', system-ui";ctx.fillText(label,Math.min(w-66,x+11),Math.max(18,y-11))}
 marker(p[0],"#22c55e","START");marker(p[p.length-1],"#f87171","END");d.stops.forEach(s=>marker(s,"#fb923c",s.minutes+" min"));ctx.fillStyle="#ffcf00";ctx.font="bold 11px 'Plus Jakarta Sans', system-ui";ctx.fillText("N ↑",w-31,19);
}
async function drivers(){
 const d=await api("/api/gps/drivers"),drivers=d.rows;
 if(state.driver&&!drivers.some(x=>x.driver_id===state.driver))state.driver="";
 const trips=await api("/api/gps/trips",{driver:state.driver,page:state.gpsPage||1,limit:50});
 const compare=drivers.find(x=>x.driver_id===state.compare),active=drivers.find(x=>x.driver_id===state.driver);
 const ids=drivers.map(x=>x.driver_id);
 const selected=(id,current,all,label)=>'<div class="field"><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options(ids,current,all)+'</select></div>';
 return head("Driver & trip review","Delivery performance by driver_id from the imported file.",link("Export drivers","/api/export/gps/drivers"))+
 '<div class="grid-2 equal">'+panel("Driver summary","Sorted by average duration; shorter is not necessarily better.",drivers.length?'<div style="max-height:460px;overflow:auto">'+table(["Driver ID","Hub","Deliveries","Avg. time","On time","Late"],[...drivers].sort((a,b)=>a.avg_duration-b.avg_duration).map(x=>row(['<button class="btn link" data-driver="'+esc(x.driver_id)+'">'+esc(x.driver_id)+'</button>',esc(x.hubs),num(x.trips),min(x.avg_duration),pill(pct(x.on_time_rate),x.on_time_rate>=settings().risk_rate?"good":"warn"),num(x.late)])))+'</div>':'<div class="empty">No driver data in the active dataset.</div>')+panel("Driver comparison","Grouped by driver_id.",'<div class="details-grid">'+selected("simDriver",state.driver,"All drivers","Review driver")+selected("compareDriver",state.compare,"Choose driver","Compare with")+'</div><h3 class="subheading">Summary</h3><div class="details-grid">'+detailItem("Deliveries",num(trips.summary.trips))+detailItem("On-time rate",pct(trips.summary.on_time_rate))+detailItem("Shortest duration",min(trips.summary.shortest))+detailItem("Longest duration",min(trips.summary.longest))+'</div>'+((active&&compare)?'<h3 class="subheading">Selected drivers</h3>'+table(["Metric",active.driver_id,compare.driver_id],[row(["Deliveries",num(active.trips),num(compare.trips)]),row(["Avg. duration",min(active.avg_duration),min(compare.avg_duration)]),row(["On-time rate",pct(active.on_time_rate),pct(compare.on_time_rate)])]):'<p class="mini-note">Select a review driver and another driver to compare.</p>'))+'</div>'+
 panel("Delivery history","Newest dispatch first",(trips.rows.length?table(["Delivery","Trip ID","Driver","Vehicle","Hub","Start (UTC)","Duration","Punctuality"],trips.rows.map(t=>row(['<button class="btn link" data-sim="'+esc(t.delivery_id)+'">'+esc(t.delivery_id)+'</button>',esc(t.trip_id),esc(t.driver_id),esc(t.vehicle_id),esc(t.hub_name),esc(t.dispatch_datetime.slice(0,16).replace("T"," ")),min(t.delivery_duration_minutes),punctual(t.punctuality)])))+pager(trips.summary.trips,trips.page,50):'<div class="empty">No deliveries</div>'),link("Export deliveries",url("/api/export/gps/trips",{driver:state.driver}),"secondary"));
}
async function dataPage(){
 const o=state.options;const s=await api("/api/summary",{});const history=canImport()?await api("/api/audit"):null;const batches=canImport()?await api("/api/import/batches"):null;const fields=["delivery_id","dispatch_datetime","weekday","dispatch_hour","distance_km","package_weight_kg","vehicle_type","traffic_level","weather","stop_sequence","driver_experience_months","warehouse_load_pct","promised_minutes","urban_density","delivery_duration_minutes"];
 return head("Data management","Import and validate delivery data. Successful imports replace the current local dataset.")+
 '<div class="metric-grid">'+metric("Source records",num(s.metrics.total),"Accepted records","database")+metric("Columns",o.gps_count?"30":"15","Imported source fields","list")+metric("First dispatch",o.bounds.first||"—","UTC date","clock")+metric("GPS routes",num(o.gps_count),"From the imported file","map")+'</div>'+
 '<div class="grid-2 equal">'+panel("Import dataset","UTF-8 CSV or .xlsx · up to 50 MB / 250,000 records",'<form id="importForm" class="upload-zone"><span class="upload-icon">⇧</span><h3>Choose a delivery dataset</h3><p>Preview cleaned rows, duplicates and validation errors before replacing data.</p><input name="file" type="file" accept=".csv,.xlsx" required><label class="switch" style="justify-content:center"><input name="confirm" type="checkbox" required> Replace the accepted local dataset</label><label class="switch" style="justify-content:center"><input name="allow_partial" id="allowPartial" type="checkbox" value="true"> Allow excluding duplicate or invalid rows</label><p class="mini-note">If unchecked, any excluded row blocks import. Review the preview first.</p><div class="actions upgrade-actions"><button type="button" id="previewImport" class="btn secondary">Preview & validate</button><button type="submit" class="btn">Import dataset</button></div><p id="importStatus" role="status"></p>'+lastErrors(batches)+'<div id="importPreview"></div></form>')+panel("Active dataset","Local database and source metadata",'<div class="details-grid">'+detailItem("Source file",o.metadata.source_name)+detailItem("Imported",o.metadata.imported_at)+detailItem("First dispatch",o.bounds.first)+detailItem("Last dispatch",o.bounds.last)+'</div><p class="mini-note">A rejected import leaves the previously accepted dataset intact. GPS data is replaced together with the deliveries.</p><a href="/api/export/deliveries" class="btn secondary" style="margin-top:15px">Backup accepted records (CSV)</a>')+'</div>'+
 (batches?panel("Data quality log (D5)","Review import batches and row-level errors.",'<div id="d5Batches">'+batchTable(batches)+'</div><div id="d5Issues"></div>'):"")+
 (history?panel("Import history","Recent accepted or rejected replacements (UTC).",history.rows.filter(x=>x.action.startsWith("import_")).length?table(["Time","Actor","Result","Details"],history.rows.filter(x=>x.action.startsWith("import_")).map(x=>row([esc(x.at),esc(x.actor),esc(caps(x.action)),esc(x.detail)]))):'<div class="empty">No imports have been recorded yet.</div>'):"")+
 panel("Input specification","15 required columns, plus 15 optional GPS columns (all or none). Other columns are ignored.",'<div class="details-grid">'+fields.map(x=>detailItem(x,["dispatch_datetime"].includes(x)?"ISO / YYYY/MM/DD / DD/MM/YYYY; explicit timezone":x==="delivery_id"?"Unique ID":x.includes("_km")?"Numeric · km":x.includes("_minutes")?"Numeric · minutes":x.includes("_pct")?"Numeric · %":"Required")).join("")+'</div>');
}
async function reports(){const s=await api("/api/summary",state.filters);return head("Reports & exports","Download source-based records, KPI summaries and driver and GPS route reports.",link("Download Excel",url("/api/export/workbook"))+btn("Print / save PDF","print"))+filterBar()+metrics(s.metrics)+'<div class="grid-3">'+[["Filtered delivery records","All source rows matching the current filters; includes punctuality and variance.",url("/api/export/deliveries")],["KPI summary","Aggregate count, rates, distance and duration for the selected filters.",url("/api/export/kpi")],["Late deliveries","Source records where actual duration exceeds promised time.",url("/api/export/deliveries",{...state.filters,punctuality:"late"})],["Driver summary","Performance by driver_id from the imported file.","/api/export/gps/drivers"],["GPS deliveries","Trip, driver, vehicle and hub per delivery.","/api/export/gps/trips"]].map(([t,d,h])=>'<section class="panel report-card"><div class="symbol" style="position:static">'+icon("file")+'</div><h3>'+esc(t)+'</h3><p>'+esc(d)+'</p>'+link("Download CSV",h,"secondary")+'</section>').join("")+'</div>'+panel("Performance summary","Choose a period grouping for the print report. Excel includes all three granularities.",periodPicker()+groupTable(s.groups[state.period||"month"]))}
const views={dashboard,deliveries,analytics,risk,gps,drivers,data:dataPage,reports,settings:accountPage};
const labels={dashboard:"Overview",deliveries:"Deliveries",analytics:"Performance analysis",risk:"Risk insights",gps:"GPS routes",drivers:"Driver & trip review",data:"Data management",reports:"Reports & exports",settings:"Settings & accounts"};
let drawToken=0;
async function render(){const token=++drawToken;const target=state.view;main.innerHTML='<div class="loading"><span class="spinner"></span>Loading…</div>';$("crumb").textContent=labels[target];document.querySelectorAll("[data-view]").forEach(el=>el.classList.toggle("active",el.dataset.view===target));try{const html=await views[target]();if(token!==drawToken)return;main.innerHTML=html;if(target==="gps")drawTrip();if(target==="data"&&!canImport()&&$("importForm"))$("importForm").outerHTML='<div class="banner info">Viewer access: dataset import is restricted to admin and manager accounts.</div>'}catch(e){if(token!==drawToken)return;main.innerHTML=head("Unable to load data","Check the local server and try again.")+'<div class="banner">'+esc(e.message)+'</div>'}}
function navigate(view){if(!views[view])return;state.view=view;state.page=1;$("sidebar").classList.remove("open");render()}
$("navigation").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)navigate(b.dataset.view)});
$("mobileMenu").onclick=()=>$("sidebar").classList.toggle("open");
if($("drawerClose"))$("drawerClose").onclick=()=>$("sidebar").classList.remove("open");
if($("topSearchForm"))$("topSearchForm").addEventListener("submit",e=>{e.preventDefault();const q=($("topSearchInput").value||"").trim();state.filters={...state.filters,q};state.page=1;navigate("deliveries")});
$("refresh").onclick=async()=>{try{state.settings=await api("/api/settings");state.stopThreshold=state.settings.stop_threshold;state.options=await api("/api/options");render();toast("Data refreshed")}catch(e){toast(e.message)}};
$("closeDetail").onclick=()=>$("detail").close();
$("detail").addEventListener("click",e=>{if(e.target===$("detail"))$("detail").close()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("sidebar").classList.contains("open"))$("sidebar").classList.remove("open")});
document.body.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
 if(b.dataset.delivery){showDelivery(b.dataset.delivery);return}
 if(b.dataset.sim){$("detail").close();state.trip=b.dataset.sim;state.driver="";navigate("gps");return}
 if(b.dataset.trip){state.trip=b.dataset.trip;document.querySelectorAll(".route-item").forEach(el=>el.classList.toggle("active",el.dataset.trip===state.trip));drawTrip();return}
 if(b.dataset.driver){state.driver=b.dataset.driver;state.gpsPage=1;render();return}
 const a=b.dataset.action;if(!a)return;if(a.startsWith("go-"))navigate(a.slice(3));else if(a==="reset-filters"){e.preventDefault();state.filters={};state.page=1;if($("topSearchInput"))$("topSearchInput").value="";render()}else if(a==="prev"){state.page=Math.max(1,state.page-1);render()}else if(a==="next"){state.page++;render()}else if(a==="reset-map"){if(state.route)renderCanvas(state.route)}else if(a==="print")window.print();
});
main.addEventListener("submit",async e=>{e.preventDefault();const form=e.target;if(form.id==="filterForm"){const p=Object.fromEntries(new FormData(form));if(p.start&&p.end&&p.start>p.end){toast("From date must not be after To date");return}state.filters=p;state.page=1;if("q" in p&&$("topSearchInput"))$("topSearchInput").value=p.q||"";render()}else if(form.id==="importForm"){await submitImport(form)}});

main.addEventListener("change",e=>{const x=e.target;if(x.id==="sort"){state.sort=x.value;state.page=1;render()}if(x.id==="direction"){state.direction=x.value;state.page=1;render()}if(x.id==="simDriver"){state.driver=x.value;render()}if(x.id==="compareDriver"){state.compare=x.value;render()}if(x.id==="stopThreshold"){const v=Number(x.value);if(v>=1&&v<=120){state.stopThreshold=v;drawTrip()}else toast("Choose a threshold between 1 and 120 minutes")}});
window.addEventListener("resize",()=>{if(state.view==="gps"&&state.route)renderCanvas(state.route)});
/* ==========================================================================
   AUTH LOBBY CONTROLLER (2-Step Landing Hero -> Split Login -> Dashboard)
   ========================================================================== */
const AUTH_KEY="lis_authenticated_user";
let appLoaded=false;
async function bootDashboard(){
 try{state.settings=await api("/api/settings");state.stopThreshold=state.settings.stop_threshold;state.options=await api("/api/options");appLoaded=true;render()}
 catch(e){main.innerHTML='<div class="banner">Could not connect to the local server. '+esc(e.message)+'</div>'}
}
function enterWorkspace(user){
 state.user=user;
 const lobby=$("authLobby"),shell=$("appShell"),avatar=$("operatorAvatar");
 if(avatar){avatar.textContent=(user.username||"A").slice(0,1).toUpperCase();avatar.title=user.username+" · "+user.role;}
 if(lobby)lobby.classList.add("is-hidden");
 if(shell)shell.classList.remove("is-locked");
 bootDashboard();
}
function switchLobbyStep(step){
 const landing=$("lobbyLanding"),login=$("lobbyLogin");
 if(!landing||!login)return;
 if(step==="login"){
  landing.classList.remove("is-active");landing.classList.add("is-hidden-left");landing.setAttribute("aria-hidden","true");
  login.classList.remove("is-hidden-right");login.classList.add("is-active");login.setAttribute("aria-hidden","false");
  setTimeout(()=>{if($("loginUsername"))$("loginUsername").focus({preventScroll:true})},220);
 }else{
  login.classList.remove("is-active");login.classList.add("is-hidden-right");login.setAttribute("aria-hidden","true");
  landing.classList.remove("is-hidden-left");landing.classList.add("is-active");landing.setAttribute("aria-hidden","false");
  setTimeout(()=>{if($("goToLoginBtn"))$("goToLoginBtn").focus({preventScroll:true})},220);
 }
}
function initAuthLobby(){
 const lobby=$("authLobby"),shell=$("appShell"),form=$("loginForm");
 if(!lobby||!shell||!form){bootDashboard();return}
 sessionStorage.removeItem(AUTH_KEY);
 fetch("/api/me").then(r=>r.ok?r.json():null).then(user=>{if(user)enterWorkspace(user)}).catch(()=>{});
 const goLogin=$("goToLoginBtn"),headerLogin=$("headerLoginBtn"),backLanding=$("backToLandingBtn");
 if(goLogin)goLogin.onclick=()=>switchLobbyStep("login");
 if(headerLogin)headerLogin.onclick=()=>switchLobbyStep("login");
 if(backLanding)backLanding.onclick=()=>switchLobbyStep("landing");

 const uInput=$("loginUsername"),pInput=$("loginPassword"),uErr=$("loginUsernameError"),pErr=$("loginPasswordError"),fErr=$("loginFormError"),fErrText=$("loginFormErrorText");
 const pwBtn=$("toggleLoginPassword"),eyeOpen=$("pwEyeOpen"),eyeOff=$("pwEyeOff");
 if(pwBtn&&pInput){
  pwBtn.onclick=()=>{
   const show=pInput.type==="password";
   pInput.type=show?"text":"password";
   pwBtn.setAttribute("aria-pressed",String(show));
   pwBtn.setAttribute("aria-label",show?"Ẩn mật khẩu":"Hiện mật khẩu");
   if(eyeOpen)eyeOpen.classList.toggle("hidden",show);
   if(eyeOff)eyeOff.classList.toggle("hidden",!show);
  };
 }
 const setErr=(inp,err,msg)=>{inp.setAttribute("aria-invalid","true");err.textContent=msg;err.classList.remove("hidden")};
 const clrErr=(inp,err)=>{inp.setAttribute("aria-invalid","false");err.textContent="";err.classList.add("hidden")};
 const hideFormErr=()=>{if(fErr){fErr.classList.add("hidden");fErrText.textContent=""}};
 if(uInput)uInput.addEventListener("input",()=>{hideFormErr();if(uInput.value.trim())clrErr(uInput,uErr)});
 if(pInput)pInput.addEventListener("input",()=>{hideFormErr();if(pInput.value)clrErr(pInput,pErr)});
 [uInput,pInput].forEach(el=>{if(el)el.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.isComposing||e.keyCode===229))e.preventDefault()})});
 if($("autofillDemoBtn"))$("autofillDemoBtn").onclick=()=>{uInput.value="admin";pInput.value="LISdemo123!";clrErr(uInput,uErr);clrErr(pInput,pErr);hideFormErr();$("loginSubmitBtn").focus()};

 let busy=false;
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  hideFormErr();
  const u=uInput.value.trim(),p=pInput.value;
  let ok=true;
  if(!u){setErr(uInput,uErr,"Vui lòng nhập tên đăng nhập.");ok=false}else clrErr(uInput,uErr);
  if(!p){setErr(pInput,pErr,"Vui lòng nhập mật khẩu.");ok=false}else clrErr(pInput,pErr);
  if(!ok){(!u?uInput:pInput).focus();return}
  busy=true;$("loginSubmitBtn").disabled=true;$("loginBtnSpinner").classList.remove("hidden");$("loginBtnText").textContent="ĐANG XÁC THỰC...";
  try{
   const user=await jsonRequest("/api/login","POST",{username:u,password:p});
   enterWorkspace(user);pInput.value="";toast("Đăng nhập thành công vào LOGISTICS IQ");
  }catch(err){
   fErrText.textContent=err.message;fErr.classList.remove("hidden");pInput.focus();
  }finally{
   busy=false;$("loginSubmitBtn").disabled=false;$("loginBtnSpinner").classList.add("hidden");$("loginBtnText").textContent="ĐĂNG NHẬP";
  }
 });

 if($("logoutBtn"))$("logoutBtn").onclick=async()=>{
  try{await jsonRequest("/api/logout","POST");lockWorkspace();toast("Đã đăng xuất khỏi phiên làm việc")}
  catch(err){toast(err.message)}
 };

 const modal=$("lobbyModal"),modalBody=$("lobbyModalBody");
 const INFO={
  features:'<h2>Cấu trúc LOGISTICS IQ</h2><p>Hệ thống xử lý dữ liệu vận tải ngoại tuyến bằng FastAPI + SQLite:</p><ul style="line-height:1.7;padding-left:18px"><li><strong>Overview &amp; KPI:</strong> Theo dõi tỷ lệ đúng hạn, xu hướng tháng và cảnh báo nhóm rủi ro.</li><li><strong>Deliveries:</strong> Lọc, tìm kiếm theo mã đơn, sắp xếp và xuất CSV theo bộ lọc.</li><li><strong>GPS Routes &amp; Haversine:</strong> Hiển thị 10.000 tuyến GPS từ file import với ngưỡng dừng cấu hình được.</li></ul>',
  kpi:'<h2>Phân tích KPI &amp; Dữ liệu</h2><p>Từ 10.000 bản ghi giao hàng gốc (<code>data/deliveries.csv</code>), hệ thống tính toán tự động:</p><ul style="line-height:1.7;padding-left:18px"><li><strong>On-time rate:</strong> 75.25% (7.525 đúng hạn / 2.475 trễ).</li><li><strong>Average duration:</strong> 50.54 phút · <strong>Distance:</strong> 10.37 km.</li><li><strong>Risk insights:</strong> Phát hiện phân khúc có tỷ lệ đúng hạn dưới ngưỡng cấu hình (mặc định 80%).</li></ul>'
 };
 document.querySelectorAll("[data-lobby-home]").forEach(el=>{
  el.onclick=e=>{e.preventDefault();const l=$("lobbyLanding");if(l)l.scrollTo({top:0,behavior:"smooth"})};
 });
 document.querySelectorAll("[data-lobby-info]").forEach(btn=>{
  btn.onclick=()=>{if(!modal||!modalBody)return;modalBody.innerHTML=INFO[btn.dataset.lobbyInfo]||INFO.features;modal.showModal()};
 });
 if(modal)modal.addEventListener("click",e=>{if(e.target===modal)modal.close()});
 if($("closeLobbyModal"))$("closeLobbyModal").onclick=()=>modal.close();
 if($("lobbyModalLogin"))$("lobbyModalLogin").onclick=()=>{modal.close();switchLobbyStep("login")};
}
function lockWorkspace(){
 state.user=null;appLoaded=false;state.view="dashboard";state.filters={};state.page=1;state.periodCompare=null;state.options=null;state.settings=null;state.driver="";state.compare="";state.trip="";state.hub="";state.gpsStatus="";state.gpsSearch="";state.gpsPage=1;state.route=null;drawToken++;
 if($("detail").open)$("detail").close();$("main").innerHTML="";$("appShell").classList.add("is-locked");$("authLobby").classList.remove("is-hidden");
 if($("loginPassword"))$("loginPassword").value="";
 switchLobbyStep("login");
}
// v1.1 core additions. Uses the original LOGISTICS IQ components and styling.
function settings(){return state.settings||{short_minutes:30,long_minutes:60,risk_rate:80,risk_sample:10,stop_threshold:5}}
function dateField(name,label,value){return '<div class="field"><label for="'+name+'">'+esc(label)+'</label><input id="'+name+'" name="'+name+'" type="date" value="'+esc(value||"")+'" required></div>'}
function fieldInput(name,label,type,value,extra=""){return '<div class="field"><label for="'+name+'">'+esc(label)+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value??"")+'" '+extra+'></div>'}
const canImport=()=>["admin","manager"].includes(state.user?.role);
const isAdmin=()=>state.user?.role==="admin";
async function jsonRequest(path,method,body){
 const res=await fetch(path,{method,headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
 const result=await res.json();
 if(res.status===401&&state.user&&path!=="/api/login"){lockWorkspace()}
 if(!res.ok)throw Error(typeof result.detail==="string"?result.detail:JSON.stringify(result.detail||"Request failed"));
 return result;
}
function dateDefaults(){
 const {first,last}=state.options.bounds;
 if(!first||!last)return {};
 const a=new Date(first+"T00:00:00Z"),b=new Date(last+"T00:00:00Z");
 const middle=new Date(Math.floor((a.valueOf()+b.valueOf())/2));middle.setUTCHours(0,0,0,0);
 const endA=middle.toISOString().slice(0,10);
 middle.setUTCDate(middle.getUTCDate()+1);
 return {start_a:first,end_a:endA,start_b:middle>b?last:middle.toISOString().slice(0,10),end_b:last};
}
function periodPicker(){const period=state.period||"month";return '<div class="field upgrade-select"><label for="periodSelect">Group by</label><select id="periodSelect">'+[["day","Day"],["week","Week"],["month","Month"]].map(([k,l])=>'<option value="'+k+'" '+(period===k?"selected":"")+'>'+l+'</option>').join("")+'</select></div>'}
function advancedAnalysis(s){
 const cfg=settings(), period=state.period||"month", groups=s.groups[period]||[];
 const compare=state.periodCompare||dateDefaults();
 return '<div class="grid-2 equal">'+panel("Duration classification","Short < "+num(cfg.short_minutes,2)+" min · Normal "+num(cfg.short_minutes,2)+"–"+num(cfg.long_minutes,2)+" min · Long > "+num(cfg.long_minutes,2)+" min",groupedBars(s.groups.duration_class,"total",v=>num(v),Math.max(1,...s.groups.duration_class.map(x=>x.total)))+groupTable(s.groups.duration_class))+
 panel("Period comparison","Compare two date ranges independently, keeping the other active filters.",'<form id="compareForm" class="upgrade-form"><div class="details-grid">'+dateField("start_a","Period A from",compare.start_a)+dateField("end_a","Period A to",compare.end_a)+dateField("start_b","Period B from",compare.start_b)+dateField("end_b","Period B to",compare.end_b)+'</div><button class="btn" type="submit">Compare periods</button><div id="compareResult" aria-live="polite"></div></form>')+'</div>'+
 panel("Performance by period","Daily, weekly (Monday start) or monthly summary.",'<div class="field upgrade-select"><label for="periodSelect">Group by</label><select id="periodSelect">'+[["day","Day"],["week","Week"],["month","Month"]].map(([k,l])=>'<option value="'+k+'" '+(period===k?"selected":"")+'>'+l+'</option>').join("")+'</select></div><div class="upgrade-scroll">'+groupTable(groups)+'</div>');
}
function compareResults(r){
 const list=[["total","Delivery count",v=>num(v)],["on_time_rate","On-time rate",v=>pct(v,2)],["late","Late deliveries",v=>num(v)],["avg_duration","Average duration",v=>min(v)],["avg_distance","Average distance",v=>num(v,2)+" km"]];
 return table(["Metric","Period A","Period B","Change B − A"],list.map(([k,label,format])=>{
  let diff=r.delta[k],d=diff===null?"—":(diff>0?"+":"")+num(diff,k==="total"||k==="late"?0:2)+(k==="on_time_rate"?" pp":k==="avg_duration"?" min":k==="avg_distance"?" km":"");
  return row([esc(label),esc(format(r.a[k])),esc(format(r.b[k])),esc(d)]);
 }));
}
async function accountPage(){
 const config=await api("/api/settings");state.settings=config;
 const admin=isAdmin(),user=state.user;
 const history=canImport()?await api("/api/audit"):null;
 const users=admin?await api("/api/users"):null;
 const controls=admin?'<form id="settingsForm" class="upgrade-form"><div class="details-grid">'+fieldInput("short_minutes","Short duration (min)","number",config.short_minutes,'required min="1" max="1440" step="0.1"')+fieldInput("long_minutes","Long duration (min)","number",config.long_minutes,'required min="2" max="2880" step="0.1"')+fieldInput("risk_rate","On-time alert threshold (%)","number",config.risk_rate,'required min="1" max="100" step="0.1"')+fieldInput("risk_sample","Minimum segment records","number",config.risk_sample,'required min="1" max="10000" step="1"')+fieldInput("stop_threshold","Default GPS stop threshold (min)","number",config.stop_threshold,'required min="1" max="120" step="0.1"')+'</div><button class="btn" type="submit">Save settings</button></form>':
 '<div class="details-grid">'+detailItem("Short threshold",config.short_minutes+" min")+detailItem("Long threshold",config.long_minutes+" min")+detailItem("Risk threshold",config.risk_rate+"%")+detailItem("Minimum sample",config.risk_sample)+detailItem("Default GPS stop threshold",config.stop_threshold+" min")+'</div><p class="mini-note">Only administrators can change these settings.</p>';
 return head("Settings & accounts","Manage duration thresholds, review rules and local user access.")+
 '<div class="grid-2 equal">'+panel("Analysis settings","Applied to delivery filters, duration groups, risk insights and the default demo GPS stop threshold.",controls)+
 panel("Your account","Signed in as "+user.username+" · "+caps(user.role),'<form id="passwordForm" class="upgrade-form">'+fieldInput("current_password","Current password","password","","required autocomplete=current-password maxlength=128")+fieldInput("new_password","New password","password","","required autocomplete=new-password minlength=8 maxlength=128")+'<button class="btn" type="submit">Change password</button><p class="mini-note">Changing your password revokes existing sessions. Use at least 8 characters.</p></form>')+'</div>'+
 (admin?'<div class="grid-2 equal">'+panel("Create a user","Admin: all functions. Manager: analysis and imports. Viewer: read and export.",'<form id="userForm" class="upgrade-form">'+fieldInput("username","Username","text","","required minlength=3 maxlength=40 autocomplete=off")+fieldInput("password","Initial password","password","","required minlength=8 maxlength=128 autocomplete=new-password")+'<div class="field"><label for="role">Role</label><select name="role" id="role"><option value="viewer">Viewer</option><option value="manager">Manager</option><option value="admin">Admin</option></select></div><button class="btn" type="submit">Create account</button></form>')+
 panel("User accounts","Local accounts; passwords are hashed and never returned.",table(["Username","Role","Created (UTC)","Manage"],users.rows.map(u=>row([esc(u.username),pill(caps(u.role),"info"),esc(u.created_at),u.username===user.username?"Current user":'<select class="role-select" aria-label="Role for '+esc(u.username)+'" data-role-user="'+esc(u.username)+'">'+["viewer","manager","admin"].map(r=>'<option value="'+r+'" '+(u.role===r?"selected":"")+'>'+caps(r)+'</option>').join("")+'</select>']))))+'</div>':'')+
 (history?panel(admin?"Activity log":"Import history","Last 100 recorded events (UTC).",history.rows.length?'<div class="upgrade-scroll">'+table(["Time (UTC)","Actor","Action","Details"],history.rows.map(x=>row([esc(x.at),esc(x.actor),esc(caps(x.action)),esc(x.detail||"—")])))+'</div>':'<div class="empty">No activity yet.</div>'):'');
}
function issueTable(issues){
 return issues.length?table(["Record","Field","Code","Reason"],issues.map(issue=>row([esc(issue.row_number??"File"),esc(issue.field??"—"),esc(issue.code),esc(issue.message)]))):'<div class="empty">No validation issues.</div>';
}
function cleaningSummary(d){
 const dates=d.first&&d.last?d.first.slice(0,10)+" – "+d.last.slice(0,10):"—";
 return '<div class="details-grid">'+detailItem("Input records",num(d.input_rows))+detailItem("Valid records",num(d.valid_rows))+detailItem("Normalized",num(d.normalized_rows))+detailItem("Exact duplicates",num(d.duplicate_rows))+detailItem("Invalid records",num(d.invalid_rows))+detailItem("Blank rows",num(d.blank_rows))+detailItem("On time",num(d.on_time))+detailItem("Late",num(d.late))+detailItem("Date range",dates)+'</div>'+
 (d.fatal?'<div class="banner">'+esc(d.fatal)+'</div>':'')+
 (d.rows.length?'<h3 class="subheading">Cleaned sample</h3>'+table(["ID","Vehicle","Duration","Distance"],d.rows.map(x=>row([esc(x.delivery_id),esc(x.vehicle_type),num(x.delivery_duration_minutes,2),num(x.distance_km,2)]))):'')+
 (d.issue_count?'<h3 class="subheading">Validation issues (first '+num(Math.min(20,d.issue_count))+' of '+num(d.issue_count)+')</h3>'+issueTable(d.issues):'');
}
function d5Pager(d,attribute,batchId=null){
 const extra=batchId===null?"":' data-d5-id="'+batchId+'"';
 const pages=Math.max(1,Math.ceil(d.total/d.limit));
 return '<div class="actions" style="margin-top:12px"><button class="btn secondary small" '+attribute+'="'+(d.page-1)+'"'+extra+' '+(d.page<=1?'disabled':'')+'>Previous</button><span class="mini-note">Page '+num(d.page)+' of '+num(pages)+'</span><button class="btn secondary small" '+attribute+'="'+(d.page+1)+'"'+extra+' '+(d.page>=pages?'disabled':'')+'>Next</button></div>';
}
function batchTable(d){
 return d.rows.length?table(["Batch","Time (UTC)","File","Result","Imported","Issues"],d.rows.map(b=>row([
  '<button class="btn link" data-d5-batch="'+b.id+'">#'+b.id+'</button>',esc(b.at),esc(b.filename),
  pill(caps(b.status),b.status==="accepted"?"good":b.status==="rejected"?"bad":"warn"),num(b.imported_rows),num(b.issue_count)])))+d5Pager(d,"data-d5-batch-page"):'<div class="empty">No D5 batches yet. Preview does not write a log; submitting a file records the result.</div>';
}
const errorLink=id=>'<a class="btn secondary" href="/api/import/batches/'+id+'/errors.xlsx">⬇ Download error rows (Excel)</a>';
const lastErrors=d=>{const b=d&&d.rows[0];return b&&b.issue_count?'<div id="lastErrors"><p>Last upload: '+esc(b.filename)+' ('+num(b.issue_count)+' issues)</p>'+errorLink(b.id)+'</div>':""};
const uploadGuide=()=>canImport()?'<section class="panel" style="border:2px solid #ffcf00;margin-bottom:18px"><h2>Upload your data here</h2><p>1. Choose a CSV or Excel file → 2. Check for errors → 3. Import the data</p><button class="btn" data-action="go-data">Go to data upload →</button></section>':"";
function batchDetail(d){
 const b=d.batch;
 return (b.issue_count?'<p>'+errorLink(b.id)+'</p>':'')+'<h3 class="subheading">Batch #'+b.id+' · '+esc(b.filename)+'</h3><p class="mini-note">'+esc(b.detail)+'</p><div class="details-grid">'+detailItem("Actor",b.actor)+detailItem("Input records",num(b.input_rows))+detailItem("Valid records",num(b.valid_rows))+detailItem("Imported",num(b.imported_rows))+detailItem("Normalized",num(b.normalized_rows))+detailItem("Duplicates",num(b.duplicate_rows))+detailItem("Invalid",num(b.invalid_rows))+detailItem("Blank rows",num(b.blank_rows))+'</div>'+issueTable(d.rows)+(d.total?d5Pager(d,"data-d5-issue-page",b.id):'' );
}
async function showD5Batch(id,page=1){
 const target=$("d5Issues");if(!target)return;
 try{const d=await api("/api/import/batches/"+id+"/issues",{page});if($("d5Issues")===target)target.innerHTML=batchDetail(d)}
 catch(e){if($("d5Issues")===target)target.innerHTML='<div class="banner">'+esc(e.message)+'</div>'}
}
async function refreshD5(page=1,batchId=null){
 const target=$("d5Batches");if(!target)return;
 try{const d=await api("/api/import/batches",{page});if($("d5Batches")!==target)return;target.innerHTML=batchTable(d);if(batchId)await showD5Batch(batchId)}
 catch(e){if($("d5Batches")===target)target.innerHTML='<div class="banner">'+esc(e.message)+'</div>'}
}
function busyImport(form,busy){
 for(const el of form.querySelectorAll("input,button"))el.disabled=busy;
}
async function submitImport(form){
 const status=$("importStatus"),body=new FormData(form);
 busyImport(form,true);status.textContent="Validating and importing…";$("lastErrors")?.remove();
 try{
  const response=await fetch("/api/import",{method:"POST",body});
  const result=await response.json();
  if(!response.ok){
   status.textContent="Import rejected: "+(result.detail||"Import failed");
   if(result.report)$("importPreview").innerHTML=cleaningSummary(result.report);
   if(result.batch_id){
    await refreshD5(1,result.batch_id);
    const report=result.report||{};
    if(report.issue_count){
     const canPartial=!report.fatal&&report.valid_rows&&!body.get("allow_partial");
     if(canPartial)status.textContent="Not imported: the file has "+num(report.issue_count)+" errors or duplicate rows. Your existing data is unchanged.";
     status.insertAdjacentHTML("beforeend",'<span class="actions upgrade-actions">'+errorLink(result.batch_id)+(canPartial?'<button type="button" class="btn" id="importValid">Import only '+num(report.valid_rows)+' valid rows</button>':'')+'</span>');
     const go=$("importValid");if(go)go.onclick=()=>{$("allowPartial").checked=true;form.requestSubmit()};
    }
   }
   return;
  }
  state.options=await api("/api/options");state.filters={};if($("topSearchInput"))$("topSearchInput").value="";state.driver="";state.compare="";state.trip="";state.hub="";state.gpsStatus="";state.gpsSearch="";state.gpsPage=1;
  toast(result.message);await render();await showD5Batch(result.batch_id);
 }catch(e){status.textContent="Could not complete request: "+e.message}
 finally{busyImport(form,false)}
}
async function previewImport(form){
 const status=$("importStatus"),file=form.querySelector("input[type=file]");
 if(!file.files.length){status.textContent="Choose a CSV or XLSX file first.";return}
 const body=new FormData();body.append("file",file.files[0]);
 busyImport(form,true);status.textContent="Validating file without changing the database…";
 try{
  const response=await fetch("/api/import/preview",{method:"POST",body});const d=await response.json();
  const report=response.ok?d:d.report;
  if(report)$("importPreview").innerHTML=cleaningSummary(report);
  else $("importPreview").innerHTML="";
  status.textContent=response.ok?(d.issue_count?"Review excluded rows before importing.":"Validation passed: "+num(d.valid_rows)+" records."):"Validation rejected: "+(d.detail||"Validation failed");
 }catch(e){status.textContent="Validation failed: "+e.message;$("importPreview").innerHTML=""}
 finally{busyImport(form,false)}
}
main.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.id==="previewImport")previewImport($("importForm"));
 if(b.dataset.d5Batch)showD5Batch(Number(b.dataset.d5Batch));
 if(b.dataset.d5BatchPage)refreshD5(Number(b.dataset.d5BatchPage));
 if(b.hasAttribute("data-d5-issue-page"))showD5Batch(Number(b.dataset.d5Id),Number(b.dataset.d5IssuePage));
});
main.addEventListener("change",async e=>{
 if(e.target.dataset.roleUser){
  const el=e.target;el.disabled=true;
  try{const r=await jsonRequest("/api/users/"+encodeURIComponent(el.dataset.roleUser)+"/role","PUT",{role:el.value});toast(r.message)}catch(err){toast(err.message)}finally{render()}
 }
 if(e.target.id==="periodSelect"){state.period=e.target.value;render()}
 if(e.target.matches("#importForm input[type=file]")){if($("importPreview"))$("importPreview").innerHTML="";if($("importStatus"))$("importStatus").textContent="";if($("allowPartial"))$("allowPartial").checked=false}
});
main.addEventListener("submit",async e=>{
 const f=e.target;if(!["compareForm","settingsForm","userForm","passwordForm"].includes(f.id))return;
 e.preventDefault();const p=Object.fromEntries(new FormData(f)),b=f.querySelector('button[type="submit"]');b.disabled=true;
 try{
  if(f.id==="compareForm"){
   state.periodCompare=p;
   const other={...state.filters};delete other.start;delete other.end;
   $("compareResult").innerHTML=compareResults(await api("/api/compare",{...other,...p}));
  }else if(f.id==="settingsForm"){
   for(const key of Object.keys(p))p[key]=Number(p[key]);
   state.settings=await jsonRequest("/api/settings","PUT",p);state.stopThreshold=state.settings.stop_threshold;toast("Analysis settings saved.");render();
  }else if(f.id==="userForm"){
   const result=await jsonRequest("/api/users","POST",p);toast(result.message);render();
  }else{
   const result=await jsonRequest("/api/password","POST",p);toast(result.message);lockWorkspace();
  }
 }catch(err){toast(err.message)}finally{b.disabled=false}
});

initAuthLobby();

main.addEventListener("click",e=>{const b=e.target.closest("[data-gps-page]");if(b){state.gpsPage=Number(b.dataset.gpsPage);state.trip="";render()}});
main.addEventListener("change",e=>{const key={gpsHub:"hub",gpsStatus:"gpsStatus",gpsSearch:"gpsSearch",simDriver:null}[e.target.id];if(key===undefined)return;if(key)state[key]=e.target.value.trim();state.gpsPage=1;state.trip="";if(key)render()},true);
