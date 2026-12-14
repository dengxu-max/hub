'use strict';
(() => {
  const paths={
    book:'M4 3h14a2 2 0 0 1 2 2v16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2 M3 19q0-2 2-2h15 M8 3v14 M14 6v7 M11 9.5h6',
    radar:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9 M12 11a1 1 0 1 0 0 2a1 1 0 0 0 0-2',
    search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    star:'m12 2 3 6.4 7 1-5 5 .9 7-5.9-3.3-6 3.3 1-7-5-5 7-1z',
    cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2 M7 2v6 M17 2v6 M3 11h18 M8 15h2 M14 15h2 M8 18h2',
    mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M8 22h8',
    chart:'M3 3v18h18 M8 17v-5 M13 17V6 M18 17V9',
    cloud:'M8 18H6a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8h-2 M12 21V11 M8 15l4-4 4 4',
    export:'M5 13v6q0 2 2 2h10q2 0 2-2v-6 M12 15V3 M8 7l4-4 4 4',
    settings:'M3 6h4m4 0h10M3 17h10m4 0h4 M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    add:'M12 5v14 M5 12h14',close:'M6 6l12 12M18 6 6 18',
    link:'M10 14l4-4 M8 11l-3 3a4 4 0 0 0 6 6l3-3 M16 13l3-3a4 4 0 1 0-6-6l-3 3',
    arrow:'M5 12h14m-6-6 6 6-6 6',spark:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3 M19 2v6 M16 5h6',
    edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4'
  };
  Hub.icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
  // Three small ink illustrations for the featured stories.
  const drawings=[
    '<path fill="#fffaf0" d="M42 64 54 14h71l-9 50z"/><path d="M46 60 56 18h64l-8 42z M42 64l-21 9h86l9-9M21 73v3h85l10-8"/><path fill="currentColor" d="M64 27h17l-4 21H60z"/><path d="M88 29h22M87 35h17M86 41h22M84 47h12M48 68h52"/><g transform="rotate(-12 25 50)"><rect x="16" y="25" width="26" height="46" rx="4" fill="#fffdf4"/><path d="M24 29h9M26 66h6M22 43h14M22 48h8M22 53h12"/></g>',
    '<path fill="#fff7e5" d="M32 25h46l8 47H23z"/><path d="M37 25q-2-13 6-13t6 13 M60 25q-2-13 6-13t6 13 M35 36h28M33 43h37M32 50h23M30 57h39"/><ellipse cx="98" cy="73" rx="32" ry="4" fill="currentColor"/><path d="M115 46q26-8 14 10-5 7-16 7" fill="none"/><path fill="#fffaf0" d="M72 41h47l-6 26q-2 10-31 4z"/><ellipse cx="95" cy="41" rx="23" ry="5" fill="currentColor"/><path d="M90 31q8-5 1-11t1-11 M100 32q10-5 3-10t2-10"/>',
    '<path fill="#fff9e9" d="M35 69V36a34 34 0 0 1 68 0v33z"/><circle fill="#eba160" cx="84" cy="30" r="10"/><path d="M35 53q23-27 46 1l20-11M35 60q33-12 67-7M67 3v65M35 39h67M15 70h115"/><path fill="currentColor" d="M111 56q-27-12-24-26 18 2 24 26 M111 55q5-22 23-26-1 17-23 26 M111 54q-13-28 4-41 9 13-4 41"/><path fill="#fff9ef" d="M96 52h29l-5 23h-19z"/><path d="m4 74 16-12 25 3 18 12z" fill="#fff9ef"/>'
  ];
  Hub.art=i=>'<svg class="art" aria-hidden="true" viewBox="0 0 145 84"><g stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+drawings[i%3]+'</g></svg>';
})();
