'use strict';
const $ = id => document.getElementById(id);
const defaults = () => ({phase:0,mode:0,seconds:0,shift:1,trust:75,groups:[{x:.27,y:.34},{x:.47,y:.25},{x:.35,y:.72},{x:.64,y:.77}],marks:[],battery:150,jobs:[0,0,0]});
let state = defaults();
try { const saved = JSON.parse(localStorage.getItem('coordinator-visual-v1')); if(saved && Array.isArray(saved.groups) && saved.groups.length===4) state = {...state,...saved}; } catch {}
let paused=false, speed=1, zoom=1, sound=false, audioCtx, last=0, drag=null;
state.jobs ||= [0,0,0];
const save = () => { try {localStorage.setItem('coordinator-visual-v1',JSON.stringify(state));} catch {} };
const terrain=$('terrain'), ctx=terrain.getContext('2d'), view=$('view'), v=view.getContext('2d');
const clock = () => {const m=330+Math.floor(state.seconds/60);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
