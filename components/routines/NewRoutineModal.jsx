import React from 'react';
import useDialogA11y from '../modals/useDialogA11y.js';
import { ROUTINE_TEMPLATES, instantiateTemplate, emptyDays, getTemplateById } from '../../lib/routineTemplates.js';
import DictarRutinaPanel from './dictado/DictarRutinaPanel.jsx';

export default function NewRoutineModal({newR, setNewR, es, msg, lbl, inp, btn, textMuted, bgCard, bgSub, border, setRoutines, setAssignRoutineId, uid, toast2, allEx}) {
  const dialogRef = React.useRef(null);
  // Un toque en el fondo NO cierra (se perdia lo tipeado). Escape solo cierra si todavia no hay nada escrito/elegido.
  // En «Dictar rutina» Escape no cierra: el texto dictado vive en el panel y se perdería.
  const pristine = !newR || (!newR.dictando && !(newR.name || "").trim() && !newR.note && !newR.alumno && (!newR.templateId || newR.templateId === "blank"));
  useDialogA11y({ open: !!newR, containerRef: dialogRef, onEscape: pristine ? function(){ setNewR(null); } : undefined });
  if (!newR) return null;
  return (
        <div
          style={{
            position:"fixed",
            inset:0,
            background:"rgba(0,0,0,.9)",
            zIndex:120,
            overflowY:"auto",
            display:"flex",
            alignItems:"safe center",
            justifyContent:"center",
            boxSizing:"border-box",
            padding:"max(12px, env(safe-area-inset-top, 0px)) 16px max(12px, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={msg("Nueva rutina", "New routine")} style={{background:bgCard,margin:0,width:"100%",maxWidth:520,borderRadius:16,padding:"20px 16px",maxHeight:"min(85dvh, calc(100dvh - 32px))",overflowY:"auto",flexShrink:0}} onClick={e=>e.stopPropagation()}>
            <div style={{fontSize:22,fontWeight:800,letterSpacing:1,marginBottom:4}}>{msg("Nueva rutina", "New routine")}</div>
            {!newR.dictando&&<div style={{fontSize:13,color:textMuted,marginBottom:14}}>{msg("Elegí una plantilla o en blanco. Podés afinar después.", "Pick a template or start blank. Refine anytime.")}</div>}
            {newR.dictando ? (
              <div>
                <div style={{marginBottom:10}}><span style={lbl}>{msg("NOMBRE", "NAME")}</span><input style={{...inp,fontSize:16}} value={newR.name} onChange={e=>setNewR(p=>({...p,name:e.target.value}))} placeholder={msg("Ej: PPL Juan", "E.g: John PPL")}/></div>
                <DictarRutinaPanel
                  allEx={allEx}
                  nombre={newR.name}
                  bgCard={bgCard}
                  bgSub={bgSub}
                  border={border}
                  textMuted={textMuted}
                  onVolver={()=>setNewR(p=>({...p,dictando:false}))}
                  onCrear={function(days){
                    // Mismo alta que CREAR, pero sin abrir la asignación: la rutina queda en el editor, sin alumno, para ajustar y «Guardar sin asignar».
                    var newId=uid();
                    setRoutines(p=>[...p,{name:newR.name,numDays:days.length,days:days,note:"",alumno:"",es_plantilla:false,collapsed:false,id:newId,created:new Date().toLocaleDateString("es-AR")}]);
                    setNewR(null);
                    toast2(msg("Rutina creada desde el dictado (falta guardar)", "Routine created from dictation (not saved yet)"));
                  }}
                />
                <div style={{display:"flex",gap:8,marginTop:12}}>
                  <button type="button" className="hov" style={{...btn(),flex:1,padding:"10px",minHeight:44}} onClick={()=>setNewR(null)}>{msg("CANCELAR", "CANCEL")}</button>
                </div>
              </div>
            ) : (<>
            <span style={lbl}>{msg("INICIO RÁPIDO", "QUICK START")}</span>
            <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:14,marginTop:6}}>
              <button type="button" className="hov" style={{...btn(newR.templateId==="blank"?"#2563EB":undefined),padding:"10px 14px",fontSize:14,fontWeight:700,borderRadius:12}} onClick={()=>setNewR(p=>({...p,templateId:"blank",numDays:p.numDays||3,days:emptyDays(p.numDays||3,es)}))}>
                {msg("En blanco", "Blank")}
              </button>
              {ROUTINE_TEMPLATES.map(function(T){
                var active=newR.templateId===T.id;
                return(
                  <button key={T.id} type="button" className="hov" style={{...btn(active?"#22C55E":undefined),padding:"10px 14px",fontSize:14,fontWeight:700,borderRadius:12,maxWidth:"100%",textAlign:"left"}} onClick={function(){
                    var tpl=getTemplateById(T.id);
                    if(!tpl) return;
                    setNewR(function(p){
                      return{...p,templateId:T.id,name:es?tpl.nameEs:tpl.nameEn,numDays:tpl.days.length,days:instantiateTemplate(tpl,es)};
                    });
                  }}>
                    {es?T.nameEs:T.nameEn}
                  </button>
                );
              })}
              {es&&(
                <button type="button" className="hov" data-dictar-rutina style={{...btn(),padding:"10px 14px",fontSize:14,fontWeight:700,borderRadius:12,minHeight:44,border:"1px solid "+border}} onClick={()=>setNewR(p=>({...p,dictando:true}))}>
                  Dictar rutina
                </button>
              )}
            </div>
            <div style={{marginBottom:10}}><span style={lbl}>{msg("NOMBRE", "NAME")}</span><input style={inp} value={newR.name} onChange={e=>setNewR(p=>({...p,name:e.target.value}))} placeholder={msg("Ej: PPL Juan", "E.g: John PPL")}/></div>
            {newR.templateId==="blank"&&(
              <div style={{marginBottom:10}}>
                <span style={lbl}>{msg("DÍAS", "DAYS")}</span>
                <div style={{display:"flex",gap:8}}>
                  {[1,2,3,4,5,6,7].map(n=>(
                    <button key={n} type="button" className="hov" style={{...btn(newR.numDays===n?"#2563EB":undefined),padding:"8px 0",flex:1,fontSize:18}} onClick={()=>setNewR(p=>({...p,numDays:n,days:emptyDays(n,es)}))}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {newR.templateId&&newR.templateId!=="blank"&&(
              <div style={{fontSize:13,color:textMuted,marginBottom:12,padding:"8px 10px",background:bgSub,borderRadius:10,border:"1px solid "+border}}>
                {(function(){
                  var T=getTemplateById(newR.templateId);
                  if(!T) return null;
                  var n=(newR.days||[]).length;
                  var ex=(newR.days||[]).reduce(function(a,d){return a+(d.exercises||[]).length;},0);
                  return(es?T.hintEs:T.hintEn)+" · "+n+(msg(" días · ", " days · "))+ex+(msg(" ejercicios", " exercises"));
                })()}
              </div>
            )}
            <button type="button" className="hov" style={{width:"100%",padding:"10px",marginBottom:12,background:"transparent",border:"1px dashed "+border,borderRadius:12,color:textMuted,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}} onClick={()=>setNewR(p=>({...p,showAdvanced:!p.showAdvanced}))}>
              {newR.showAdvanced?(msg("▲ Menos opciones", "▲ Fewer options")):(msg("▼ Nota, alumno, nombres de día", "▼ Note, client, day names"))}
            </button>
            {newR.showAdvanced&&(
              <div style={{marginBottom:12}}>
                <div style={{marginBottom:8}}>
                  <span style={lbl}>{msg("NOTA (opcional)", "NOTE (optional)")}</span>
                  <input style={inp} value={newR.note||""} onChange={e=>setNewR(p=>({...p,note:e.target.value}))} placeholder={msg("Ej: Lun, Mie, Vie", "E.g. Mon, Wed, Fri")}/>
                </div>
                <div style={{marginBottom:8}}>
                  <span style={lbl}>{msg("ALUMNO (opcional)", "CLIENT (optional)")}</span>
                  <input style={inp} value={newR.alumno||""} onChange={e=>setNewR(p=>({...p,alumno:e.target.value}))} placeholder={msg("Asigná también desde la tarjeta del alumno", "Or assign from client card")}/>
                </div>
                <label style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,cursor:"pointer",fontSize:13,color:textMuted,fontWeight:700}}>
                  <input type="checkbox" checked={!!newR.es_plantilla} onChange={e=>setNewR(p=>({...p,es_plantilla:e.target.checked}))}/>
                  {msg("Guardar como plantilla (sin asignar a un alumno)", "Save as template (no client assigned)")}
                </label>
                <span style={lbl}>{msg("NOMBRE DE CADA DÍA", "NAME EACH DAY")}</span>
                <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:6}}>
                  {(newR.days||[]).map(function(d,di){return(
                    <div key={"new-routine-day-"+di} style={{display:"flex",alignItems:"center",gap:8}}>
                      <span style={{fontSize:13,fontWeight:700,color:textMuted,width:52,flexShrink:0}}>{msg("Día", "Day")} {di+1}</span>
                      <input style={{...inp,marginBottom:0,flex:1}} value={d.label||""} onChange={function(e){
                        var val=e.target.value;
                        setNewR(function(p){return{...p,days:p.days.map(function(dd,ddi){return ddi===di?{...dd,label:val}:dd})}});
                      }} placeholder={msg("Ej: Empuje, Pierna…", "E.g. Push, Legs…")}/>
                    </div>
                  )})}
                </div>
              </div>
            )}
            <div style={{display:"flex",gap:8}}>
              <button type="button" className="hov" style={{...btn(),flex:1,padding:"10px"}} onClick={()=>setNewR(null)}>{msg("CANCELAR", "CANCEL")}</button>
              <button type="button" className="hov" style={{...btn("#2563EB"),flex:2,padding:"10px",fontSize:17,fontWeight:800}} onClick={()=>{
                if(!newR.name.trim()){toast2(msg("Pon un nombre", "Add a name"));return;}
                var payload={name:newR.name,numDays:newR.numDays,days:newR.days,note:newR.note||"",alumno:newR.alumno||"",es_plantilla:!!newR.es_plantilla,collapsed:false};
                var newId=uid();
                setRoutines(p=>[...p,{...payload,id:newId,created:new Date().toLocaleDateString("es-AR")}]);
                if(!newR.es_plantilla) setAssignRoutineId(newId);
                setNewR(null);
                toast2(msg("Rutina creada (falta guardar)", "Routine created (not saved yet)"));
              }}>{msg("CREAR", "CREATE")}</button>
            </div>
            </>)}
          </div>
        </div>
  );
}
