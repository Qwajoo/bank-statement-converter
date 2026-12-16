'use client';
import {useState} from 'react';
import type {UiStrings} from '@/lib/ui-strings';
export function ContactForm({s}:{s:UiStrings}){
 const [state,setState]=useState<'idle'|'sending'|'stored'|'error'>('idle');
 return <form className="contact-form" data-shipsite-contact onSubmit={async event=>{event.preventDefault();if(state==='sending')return;setState('sending');const data=new FormData(event.currentTarget);try{const response=await fetch('/api/_site/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),message:data.get('message'),path:location.pathname})});const body=await response.json();setState(response.ok&&body.stored?'stored':'error');}catch{setState('error');}}}>
 <label htmlFor="contact-email">{s.contactEmail}</label><input id="contact-email" type="email" name="email" required autoComplete="email" maxLength={254}/>
 <label htmlFor="contact-message">{s.contactMessage}</label><textarea id="contact-message" name="message" required maxLength={10000} rows={6}/>
 <p className="hint">{s.contactPrivacy}</p><button type="submit" className="ss-primary" aria-busy={state==='sending'}>{state==='sending'?s.contactSending:s.contactSend}</button>
 <p data-shipsite-status role="status" aria-live="polite">{state==='stored'?s.contactStored:state==='error'?s.contactFailed:''}</p>
 </form>;
}
