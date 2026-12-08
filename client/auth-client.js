import {initializeApp} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onIdTokenChanged,setPersistence,browserSessionPersistence} from 'firebase/auth';
import {DriveStore,driveError} from './drive-store.js';
import config from './firebase-web-config.json';
const auth=getAuth(initializeApp(config)),provider=new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.appdata');
provider.setCustomParameters({prompt:'select_account'});
let driveToken=null,driveUID=null,expiresAt=0,authorizing=false,handledUID=null;
await setPersistence(auth,browserSessionPersistence);
const getDriveToken=async()=>{if(!driveToken||auth.currentUser?.uid!==driveUID||Date.now()>=expiresAt)throw driveError('請按「連接 Google Drive」授權個人儲存空間。',401);return driveToken};
const makeStore=()=>new DriveStore(getDriveToken,d=>window.priceIslandValidData(d),options=>window.priceIslandChooseDriveVersion(options));window.priceIslandDrive=makeStore();
window.priceIslandDriveReady=()=>!!driveToken&&driveUID===auth.currentUser?.uid&&Date.now()<expiresAt;
window.priceIslandLogin=async()=>{
 if(authorizing)return;authorizing=true;
 try{const r=await signInWithPopup(auth,provider),credential=GoogleAuthProvider.credentialFromResult(r);if(!credential?.accessToken)throw driveError('Google 未提供 Drive 存取授權。');if(driveUID!==r.user.uid)window.priceIslandDrive=makeStore();driveToken=credential.accessToken;driveUID=r.user.uid;expiresAt=Date.now()+50*60*1000;handledUID=r.user.uid;await window.priceIslandSetUser(r.user,()=>r.user.getIdToken(),true)}catch(e){window.priceIslandAuthError(e.code==='auth/unauthorized-domain'?'此網域尚未加入 Firebase 的授權網域清單。':e.code==='auth/popup-blocked'?'請允許此網站開啟 Google 登入視窗。':e.code==='auth/popup-closed-by-user'?'已取消 Google 登入。':e.message||'Google 登入失敗：'+e.code)}finally{authorizing=false}
};
window.priceIslandSignOut=async()=>{try{await signOut(auth);driveToken=null;driveUID=null;expiresAt=0;window.priceIslandDrive=makeStore()}catch{window.priceIslandAuthError('登出失敗，請稍後再試。')}};
onIdTokenChanged(auth,u=>{if(authorizing)return;if(u?.uid===handledUID)return;handledUID=u?.uid||null;if(!u){driveToken=null;driveUID=null;expiresAt=0}window.priceIslandSetUser(u,u?()=>u.getIdToken():null,false)});
