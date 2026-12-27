
const glyph={
 sprout:'M12 21V12M12 17C4 17 2 12 2 8c7 0 10 3 10 9ZM12 12C12 5 16 3 22 3c0 5-2 9-10 9Z',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 moon:'M20.9 14.2A9.2 9.2 0 0 1 9.8 3.1a9.2 9.2 0 1 0 11.1 11.1Z',
 home:'M3 9.7 12 2l9 7.7V19a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 chart:'M3 3v16a2 2 0 0 0 2 2h16M6 14l4.8-5.3 4 3.4L21 5',
 drop:'M12 2c-2.6 4.3-7 8.6-7 12.5a7 7 0 0 0 14 0C19 10.6 14.6 6 12 2ZM8.5 15a4 4 0 0 0 3 3',
 tune:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 sliders:'M6 3v4m0 5v9M12 3v10m0 5v3M18 3v3m0 5v10M4 7h4v5H4zM10 13h4v5h-4zM16 6h4v5h-4z',
 thermo:'M14.5 13.5V5a3 3 0 0 0-6 0v8.5a4.8 4.8 0 1 0 6 0ZM11.5 10v7m-1 0a1 1 0 1 1 2 0 1 1 0 1 1-2 0ZM18 5h2m-2 4h1',
 leaf:'M20.5 3c-3 2-9 .7-13.2 4-5.2 4-3 12.8 3.6 12.8C19.5 19.8 21.3 12 20.5 3ZM3 21l12-11',
 probe:'M15 10V4.5a2.5 2.5 0 0 0-5 0v5.7a4 4 0 1 0 5 0ZM12.5 7v6M3 17h3m12 0h3M4 21h16',
 mist:'M5 13h14l2 5a2 2 0 0 1-2 3H5a2 2 0 0 1-2-3l2-5ZM7 9C4 6 10 6 7 3m5 6c-3-3 3-4 0-7m5 7c-3-3 3-3 0-6m-6 11h2',
 wind:'M3 8h9a3 3 0 1 0-3-3M2 12h17a2.6 2.6 0 1 0-2.5-3.4M4 16h9a3 3 0 1 1-3 3',
 fan:'M14.1 12a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 1 1 4.2 0ZM10.4 10.4C6.5 3 13 1 16.1 2.7c2.8 1.6-2 3.4-2.8 7.7M13.6 13.6C17.5 21 11 23 7.9 21.3c-2.8-1.6 2-3.4 2.8-7.7M13.6 10.4C21 6.5 23 13 21.3 16.1c-1.6 2.8-3.4-2-7.7-2.8M10.4 13.6C3 17.5 1 11 2.7 7.9c1.6-2.8 3.4 2 7.7 2.8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
 alert:'M10.2 4.2a2 2 0 0 1 3.6 0l8 14a1.8 1.8 0 0 1-1.7 2.8H3.9a1.8 1.8 0 0 1-1.7-2.8ZM12 9v4m0 4h.01',
 close:'M6 6l12 12M6 18 18 6',
 bell:'M4 17c0-2 2-3 2-6V9a6 6 0 1 1 12 0v2c0 3 2 4 2 6ZM10 20c1 2 3 2 4 0',
 shield:'M12 2c3 2 5 3 8 3v7c0 4.7-4.3 8.4-8 10-3.7-1.6-8-5.3-8-10V5q4.5 0 8-3Zm-4 10 2.7 2.8 5-5.5',
 log:'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h8m-8 4h8m-8 4h5',
 lab:'M9 3h6m-5 0v7L4 18a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3l-6-8V3M7 14h10',
 chip:'M5 5h14v14H5zM9 9h6v6H9zm0-7v3m6-3v3m0 14v3m-6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 flask:'M4 3h16l-2 18H6ZM5 9h14M14 13h4m-4 4h4',
 reset:'M4 5v5h5M4 10a8.6 8.6 0 1 1 .8 6',
 play:'M7 4l13 8-13 8Z',
 stop:'M5 5h14v14H5z',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 6V3M9 2h6m3 6 2-2m-8 8 3-3',
 edit:'M16 5l3 3M5 15l12-12a2.1 2.1 0 0 1 3 3L8 18l-5 2Z'
};
const ico=(k,n=20,cls='')=>`<svg class="icon ${cls}" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true"><path d="${glyph[k]}"/></svg>`;
const tile=(i,tone='',n=22,spin=false)=>`<span class="tile ${tone}">${ico(i,n,spin?'spin':'')}</span>`;
function scenery(){
 let day=isDay(),u=day?1-untilSwitch()/dayLength():1-untilSwitch()/(86400-dayLength());
 const x=38+268*u,y=154-109*4*u*(1-u);
 let leaves='';
 for(const [x,y,a,s] of [[342,207,-13,1.15],[353,206,23,1.01],[318,202,-38,.8],[262,203,19,.49],[198,203,-27,.46],[126,194,-43,.65],[389,186,-16,1.43],[396,184,9,1.3]]){
  leaves+=`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0Q-7-81 19-105" stroke="currentColor" fill="none" stroke-width="2"/>`;
  for(let i=0;i<5;i++){
   let size=1-i*.085;
   leaves+=`<g transform="translate(${i*i*.6-1} ${-24-i*16}) rotate(${i*3}) scale(${size})"><path d="M0 0Q-34 2-36-35Q-5-27 0 0M0-5Q3-32 31-37Q28-10 0-5"/></g>`;
  }
  leaves+='</g>';
 }
 return `<svg class="sky" viewBox="0 0 402 193" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
 <defs>
 <radialGradient id="halo"><stop stop-color="${day?'#eff677':'#c6ebff'}" stop-opacity=".47"/><stop offset="1" stop-color="${day?'#aaf694':'#ceeaff'}" stop-opacity="0"/></radialGradient>
 <linearGradient id="hills"><stop stop-color="currentColor" stop-opacity="0"/><stop offset=".46" stop-color="currentColor" stop-opacity=".6"/><stop offset="1" stop-color="currentColor"/></linearGradient>
 </defs>
 ${Array.from({length:18},(_,i)=>`<circle cx="${(i*53)%331+33}" cy="${7+(i*29+12)%99}" r="${i%4?.85:1.55}" fill="#f3ffcf" opacity="${day?.45:.76}"/>`).join('')}
 <path d="M38 154Q172 -64 306 154" stroke="#fff" stroke-dasharray="3 5" stroke-linecap="round" stroke-width="1.45" fill="none" opacity=".48"/>
 <circle cx="${x}" cy="${y}" r="53" fill="url(#halo)"/>
 <g transform="translate(${x} ${y})">${day?`<circle r="20" fill="#fff5a9"/>${Array.from({length:12},(_,i)=>`<path d="M0-27v-5" transform="rotate(${i*30})" stroke="#fffaac" stroke-width="2.1" stroke-linecap="round"/>`).join('')}`:'<path d="M-5-20 A21 21 0 1 0 20 5 A19 19 0 0 1-5-20" fill="#e1efff"/>'}</g>
 <path d="M-50 150Q-9 102 89 117T241 90Q280 62 345 86T480 60V220H-50" fill="${day?'#b4d77e':'#8c92c4'}" opacity=".49"/>
 <path d="M-10 165C86 69 148 127 202 118C237 113 265 90 300 88Q353 83 415 48V201H-10" fill="${day?'#81b879':'#527697'}"/>
 <path d="M1 151C91 106 118 105 205 138S324 129 421 95V201H1" fill="${day?'#488c61':'#35516e'}"/>
 <path d="M0 209Q79 143 175 155T321 128Q380 83 436 91V223" fill="${day?'#225c47':'#203d56'}"/>
 <g fill="currentColor" color="${day?'#154937':'#182e44'}">${leaves}</g>
 <path d="M-15 198Q136 147 263 176T425 128V210" fill="${day?'#113f32':'#182e44'}"/>
 </svg>`;
}

