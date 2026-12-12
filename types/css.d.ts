// Importurile de CSS (globals.css etc.). Next le declară în next-env.d.ts, dar acela e generat la build
// și lipsește din CI, unde typecheck-ul rulează înainte de build (TS 6 verifică și importurile fără nume).
declare module '*.css';
