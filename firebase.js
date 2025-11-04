// Optional Firebase config. Leave ENABLE_FIREBASE=false to use localStorage only.
window.TASK_APP_FIREBASE = {
  ENABLE_FIREBASE: false,
  CONFIG: {
    apiKey: "",
    authDomain: "",
    projectId: "",
  },
  COLLECTION: "tasks_demo_v1"
};

window.getFirestoreIfEnabled = function(){
  try{
    const cfg = window.TASK_APP_FIREBASE;
    if(!cfg?.ENABLE_FIREBASE) return null;
    if(!cfg.CONFIG?.apiKey || !cfg.CONFIG?.projectId) return null;
    if(!window.firebase) return null;
    const app = window.firebase.apps?.length ? window.firebase.apps[0] : window.firebase.initializeApp(cfg.CONFIG);
    return window.firebase.firestore(app);
  }catch(e){
    console.warn('Firebase init failed, using localStorage.', e);
    return null;
  }
}


