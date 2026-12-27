import {useState} from 'react';
import {Card} from '../ui';
import type {EditorialPage} from '../../website-cms/content';

import {parsePolicyText,policyText} from './policyText';

export default function PolicyEditor({page,onChange,onValidity}:{page:EditorialPage;onChange:(page:EditorialPage)=>void;onValidity:(valid:boolean)=>void}){
 const [original]=useState(page.blocks),[text,setText]=useState(()=>policyText(page.blocks)),[invalid,setInvalid]=useState(false);
 return <Card className="om-policy-editor">
  <label>نص الوثيقة
   <textarea rows={16} value={text} aria-invalid={invalid} onChange={event=>{
    const value=event.target.value,blocks=parsePolicyText(value,original);
    setText(value);setInvalid(!blocks);onValidity(!!blocks);
    if(blocks)onChange({...page,blocks});
   }}/>
  </label>
  <p className="ap-muted">ابدأ البند برقم وعنوان، ثم اكتب النص في السطر التالي واترك سطراً فارغاً قبل البند التالي.</p>
  {invalid&&<p role="alert">راجع ترقيم العناوين ومحتوى البنود قبل المعاينة.</p>}
 </Card>;
}
