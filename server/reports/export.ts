import {createClient} from '@supabase/supabase-js';
import {gatewayTargetAllowed} from '../runtime/target.ts';
import {readFile,mkdtemp,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {deflateSync} from 'node:zlib';
import {reportKinds,reportPresentation,reportValue,type Report,type Column,type ReportQuery,type ReportFormat} from '../../src/reports/model.ts';

const xml=(value:unknown)=>String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&apos;");
const run=promisify(execFile);
const packageRels='http://schemas.openxmlformats.org/package/2006/relationships';
const officeRels='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const typeNs='http://schemas.openxmlformats.org/package/2006/content-types';
const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const wordNs='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const drawNs='http://schemas.openxmlformats.org/drawingml/2006/main';
const pngDefault='<Default Extension="png" ContentType="image/png"/>';
const defaults='<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+pngDefault;
const relationships=(body:string)=>'<Relationships xmlns="'+packageRels+'">'+body+'</Relationships>';
const relation=(id:string,type:string,target:string)=>'<Relationship Id="'+id+'" Type="'+officeRels+'/'+type+'" Target="'+target+'"/>';
const contentTypes=(body:string)=>'<Types xmlns="'+typeNs+'">'+defaults+body+'</Types>';
const override=(part:string,type:string)=>'<Override PartName="/'+part+'" ContentType="'+type+'"/>';
const defaultQuery:ReportQuery={scope:'platform',agents:[],operation:''};
const safeNumber=(v:unknown)=>/^-?\d+(?:\.\d+)?$/.test(String(v))&&Number.isFinite(Number(v))&&String(v).replace(/[-.]/g,'').replace(/^0+/,'').length<=15;
const display=(value:unknown,column:Column)=>reportValue(value,column.type);
function reportCaption(report:Report,kind:string,query:ReportQuery){
 const presentation=reportPresentation(report,kind,query);
 return {presentation,subtitle:presentation.scope+' · '+presentation.range+(query.operation?' · '+presentation.operation:'')};
}
function crc(b:Uint8Array){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=c>>>1^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
export function zip(entries:Record<string,string|Uint8Array>){const parts:Buffer[]=[],central:Buffer[]=[];let offset=0;for(const[name,content]of Object.entries(entries)){const n=Buffer.from(name),b=typeof content==='string'?Buffer.from(content):Buffer.from(content),h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt32LE(crc(b),14);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);parts.push(h,n,b);const d=Buffer.alloc(46);d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,4);d.writeUInt16LE(20,6);d.writeUInt16LE(0x800,8);d.writeUInt32LE(crc(b),16);d.writeUInt32LE(b.length,20);d.writeUInt32LE(b.length,24);d.writeUInt16LE(n.length,28);d.writeUInt32LE(offset,42);central.push(d,n);offset+=h.length+n.length+b.length;}const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(entries).length,8);end.writeUInt16LE(Object.keys(entries).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...parts,directory,end]);}

function workbookRows(report:Report,kind:string,query:ReportQuery){
 const {presentation,subtitle}=reportCaption(report,kind,query);
 const prefix:unknown[][]=[['أمنية — '+report.title],[subtitle],['وقت إعداد التقرير',reportValue(report.at,'time')],[],
  ...presentation.metrics.map(x=>[x.label,x.value]),...presentation.comparisons.map(x=>[x.label,x.value])];
 const header=prefix.length+2;
 const rows=[...prefix,[],report.columns.map(x=>x.label),...report.rows.map(r=>report.columns.map(c=>r[c.key]))];
 return {rows,header,presentation};
}
function excelColumn(index:number){
 let name='';
 for(let i=index+1;i>0;i=Math.floor((i-1)/26))name=String.fromCharCode((i-1)%26+65)+name;
 return name;
}
function sheetBody(rows:unknown[][],columns:Column[],header:number){
 return rows.map((row,index)=>{
  const rowNo=index+1;
  return '<row r="'+rowNo+'"'+(rowNo===1?' ht="26" customHeight="1"':'')+'>'+row.map((raw,i)=>{
   const ref=excelColumn(i)+rowNo,col=index>=header?columns[i]:undefined;
   const numeric=col&&['money','number'].includes(col.type)&&safeNumber(raw);
   const style=rowNo===1?2:rowNo===header?3:col?.type==='money'?1:0;
   if(numeric)return '<c r="'+ref+'" s="'+style+'"><v>'+Number(raw)+'</v></c>';
   const value=col?display(raw,col):String(raw??'');
   return '<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
  }).join('')+'</row>';
 }).join('');
}
function sheet(rows:unknown[][],columns:Column[],header:number,logo=false){
 return '<worksheet xmlns="'+sheetNs+'" xmlns:r="'+officeRels+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="1">'+
  '<pane ySplit="'+header+'" topLeftCell="A'+(header+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
  '<cols><col min="1" max="'+Math.max(1,columns.length)+'" width="25" customWidth="1"/></cols><sheetData>'+sheetBody(rows,columns,header)+'</sheetData>'+
  (columns.length?'<autoFilter ref="A'+header+':'+excelColumn(columns.length-1)+Math.max(header,rows.length)+'"/>':'')+(logo?'<drawing r:id="drawing"/>':'')+'</worksheet>';
}
const xlsxStyles='<styleSheet xmlns="'+sheetNs+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0 &quot;د.ع&quot;"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><color rgb="FFD71932"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>'+
 '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD71932"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders>'+
 '<cellStyleXfs count="1"><xf/></cellStyleXfs>'+
 '<cellXfs count="4"><xf fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="0" fillId="0" borderId="0" xfId="0" numFmtId="164" applyNumberFormat="1"/><xf fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function imageSize(logo:Uint8Array){
 const data=Buffer.from(logo);
 const width=data.length>=24?data.readUInt32BE(16):0,height=data.length>=24?data.readUInt32BE(20):0;
 return {cx:1050000,cy:width&&height?Math.round(1050000*height/width):304800};
}
function imagePicture(id:string){return '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="أمنية"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>';}
export function workbook(report:Report,logo:Uint8Array,kind='general',query=defaultQuery){
 const {rows,header,presentation}=workbookRows(report,kind,query),{cx,cy}=imageSize(logo);
 const seriesCols:Column[]=[{key:'day',label:'الفترة',type:'text'},...presentation.chartColumns.map(col=>({key:col.key,label:col.label,type:col.key==='count'?'number' as const:'money' as const}))];
 const seriesRows=[seriesCols.map(col=>col.label),...presentation.series.map(row=>seriesCols.map(col=>row[col.key as keyof typeof row]))];
 const withTrend=!!presentation.series.length;
 const sheetType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml';
 const entries:Record<string,string|Uint8Array>={
  '[Content_Types].xml':contentTypes(override('xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml')+override('xl/worksheets/sheet1.xml',sheetType)+
   (withTrend?override('xl/worksheets/sheet2.xml',sheetType)+override('xl/drawings/drawing2.xml','application/vnd.openxmlformats-officedocument.drawing+xml')+override('xl/charts/chart1.xml','application/vnd.openxmlformats-officedocument.drawingml.chart+xml'):'')+
   override('xl/styles.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml')+override('xl/drawings/drawing1.xml','application/vnd.openxmlformats-officedocument.drawing+xml')),
  '_rels/.rels':relationships(relation('r1','officeDocument','xl/workbook.xml')),
  'xl/workbook.xml':'<workbook xmlns="'+sheetNs+'" xmlns:r="'+officeRels+'"><sheets><sheet name="التقرير" sheetId="1" r:id="r1"/>'+(withTrend?'<sheet name="الاتجاه" sheetId="2" r:id="r3"/>':'')+'</sheets></workbook>',
  'xl/_rels/workbook.xml.rels':relationships(relation('r1','worksheet','worksheets/sheet1.xml')+relation('r2','styles','styles.xml')+(withTrend?relation('r3','worksheet','worksheets/sheet2.xml'):'')),
  'xl/styles.xml':xlsxStyles,
  'xl/worksheets/sheet1.xml':sheet(rows,report.columns,header,true),
  'xl/worksheets/_rels/sheet1.xml.rels':relationships(relation('drawing','drawing','../drawings/drawing1.xml')),
  'xl/drawings/drawing1.xml':'<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="'+drawNs+'" xmlns:r="'+officeRels+'"><xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="'+cx+'" cy="'+cy+'"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="شعار أمنية"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="logo"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>',
  'xl/drawings/_rels/drawing1.xml.rels':relationships(relation('logo','image','../media/logo.png')),
  'xl/media/logo.png':logo,
 };
 if(withTrend){
  entries['xl/worksheets/sheet2.xml']=sheet(seriesRows,seriesCols,1,true);
  entries['xl/worksheets/_rels/sheet2.xml.rels']=relationships(relation('drawing','drawing','../drawings/drawing2.xml'));
  entries['xl/drawings/_rels/drawing2.xml.rels']=relationships(relation('chart','chart','../charts/chart1.xml'));
  const ch='http://schemas.openxmlformats.org/drawingml/2006/chart';
  entries['xl/drawings/drawing2.xml']='<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="'+drawNs+'" xmlns:r="'+officeRels+'"><xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="6000000" cy="3200000"/><xdr:graphicFrame><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="اتجاه الأداء"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+ch+'"><c:chart xmlns:c="'+ch+'" r:id="chart"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
  const last=seriesRows.length;
  const isCount=(col:typeof presentation.chartColumns[number])=>col.key==='count';
  const lines=presentation.chartColumns.map((col,i)=>({ax:isCount(col)?'count':'money',markup:'<c:ser><c:idx val="'+i+'"/><c:order val="'+i+'"/><c:tx><c:v>'+xml(col.label)+'</c:v></c:tx><c:spPr><a:ln><a:solidFill><a:srgbClr val="'+col.color.slice(1)+'"/></a:solidFill></a:ln></c:spPr><c:cat><c:strRef><c:f>\'الاتجاه\'!$A$2:$A$'+last+'</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>\'الاتجاه\'!$'+excelColumn(i+1)+'$2:$'+excelColumn(i+1)+'$'+last+'</c:f></c:numRef></c:val></c:ser>'}));
  const secondary=lines.some(line=>line.ax==='count');
  const chart=(key:string,category:number,axis:number)=>'<c:lineChart><c:grouping val="standard"/>'+lines.filter(line=>line.ax===key).map(line=>line.markup).join('')+'<c:axId val="'+category+'"/><c:axId val="'+axis+'"/></c:lineChart>';
  const cat=(id:number,axis:number,hidden=false)=>'<c:catAx><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="'+(hidden?1:0)+'"/><c:axPos val="b"/><c:crossAx val="'+axis+'"/><c:crosses val="autoZero"/></c:catAx>';
  const val=(id:number,category:number,position:'l'|'r')=>'<c:valAx><c:axId val="'+id+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="'+position+'"/><c:crossAx val="'+category+'"/><c:crosses val="'+(position==='r'?'max':'autoZero')+'"/></c:valAx>';
  entries['xl/charts/chart1.xml']='<c:chartSpace xmlns:c="'+ch+'"><c:chart><c:plotArea><c:layout/>'+chart('money',123,456)+(secondary?chart('count',789,791):'')+
   cat(123,456)+val(456,123,'l')+(secondary?cat(789,791,true)+val(791,789,'r'):'')+'</c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>';
 }
 return zip(entries);
}

function chartGeometry(presentation:ReturnType<typeof reportPresentation>){
 const {series,chartColumns}=presentation;
 const money=chartColumns.filter(col=>col.key!=='count');
 const values=series.flatMap(row=>money.flatMap(col=>row[col.key]==null?[]:[Number(row[col.key])])).filter(Number.isFinite);
 if(!series.length||!chartColumns.length)return null;
 const low=Math.min(0,...values),high=Math.max(0,...values);
 const countHigh=chartColumns.some(col=>col.key==='count')?Math.max(1,...series.map(row=>Number(row.count)||0)):null;
 const y=(n:number)=>116-((n-low)/(high-low||1))*98;
 const lines=chartColumns.map(col=>({...col,points:series.map((row,index)=>{
  const raw=row[col.key];
  const value=raw==null?null:Number(raw);
  return {x:38+index*493/Math.max(1,series.length-1),y:value===null?null:col.key==='count'&&countHigh?116-value/countHigh*98:y(value)};
 })}));
 return {lines,zero:y(0),first:series[0].day,last:series.at(-1)!.day,low,high,countHigh};
}

export function printDocument(report:Report,logo:Uint8Array,kind='general',query=defaultQuery,font?:Uint8Array|null){
 const {presentation,subtitle}=reportCaption(report,kind,query),geometry=chartGeometry(presentation);
 const chart=geometry?'<figure><figcaption>تطوّر الأداء</figcaption><svg viewBox="0 0 555 145" xmlns="http://www.w3.org/2000/svg" aria-label="اتجاه الأداء">'+
  '<path d="M37 18V116H534 M37 '+geometry.zero+'H534'+(geometry.countHigh===null?'':' M534 18V116')+'" stroke="#dedce1" fill="none"/>'+
  geometry.lines.map(line=>{let start=true;return '<path d="'+line.points.map(p=>{if(p.y===null){start=true;return '';}const prefix=start?'M':'L';start=false;return prefix+p.x+' '+p.y;}).join(' ')+'" fill="none" stroke="'+line.color+'" stroke-width="2"/>'+line.points.filter(p=>p.y!==null).map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+(line.points.length<=20?2:0)+'" fill="'+line.color+'"/>').join('');}).join('')+
  '<g font-size="8" fill="#171717" direction="ltr" style="unicode-bidi:isolate"><text x="34" y="18" text-anchor="end">'+xml(geometry.high)+'</text><text x="34" y="117" text-anchor="end">'+xml(geometry.low)+'</text><text x="38" y="137" text-anchor="start">'+xml(geometry.first)+'</text>'+
  (geometry.first===geometry.last?'':'<text x="534" y="137" text-anchor="end">'+xml(geometry.last)+'</text>')+
  (geometry.countHigh===null?'':'<text x="538" y="18">'+xml(geometry.countHigh)+'</text><text x="538" y="117">0</text>')+'</g></svg><p>'+
  geometry.lines.map(line=>'<b style="color:'+line.color+'">'+xml(line.label)+'</b>').join(' · ')+'</p></figure>':'';
 const css=font?'@font-face{font-family:Report;src:url(data:font/woff2;base64,'+Buffer.from(font).toString('base64')+')}':'';
 const pageNumber='@page{size:A4 landscape;margin:13mm;@bottom-center{content:counter(page) " / " counter(pages);font-size:9pt;color:#6b5b63}}';
 const header='<header><img alt="أمنية" src="data:image/png;base64,'+Buffer.from(logo).toString('base64')+'"><div><h1>'+xml(report.title)+'</h1><p>'+xml(subtitle)+'</p><p>وقت إعداد التقرير '+xml(reportValue(report.at,'time'))+'</p></div></header>';
 const metrics=[...presentation.metrics,...presentation.comparisons];
 return '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src data:; font-src data:; style-src &#39;unsafe-inline&#39;"><title>'+xml(report.title)+'</title><style>'+css+pageNumber+
  'body{font:12px Report,Arial,sans-serif;color:#171717;margin:0}header{display:flex;align-items:center;gap:22px;border-bottom:3px solid #d71932;padding-bottom:10px}header img{width:110px;max-height:54px;object-fit:contain}header p,h1{margin:0 0 4px}h1{font-size:22px}dl{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}dl div{background:#f8edf1;border:1px solid #eee0e5;padding:6px 9px;border-radius:6px}dd{font-weight:bold;margin:0}figure{margin:14px 0;break-inside:avoid}figure svg{width:min(650px,100%);height:auto;display:block;margin:auto}figure p{text-align:center;margin:0}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #e8dee3;padding:6px 8px;text-align:right;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#d71932;color:white}tbody tr:nth-child(even){background:#fbf6f7}tr{break-inside:avoid}thead{display:table-header-group}@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style><body>'+header+
  (metrics.length?'<dl>'+metrics.map(x=>'<div><dt>'+xml(x.label)+'</dt><dd>'+xml(x.value)+'</dd></div>').join('')+'</dl>':'')+chart+
  '<h2>تفاصيل التقرير</h2>'+(report.rows.length?'<table><thead><tr>'+report.columns.map(c=>'<th>'+xml(c.label)+'</th>').join('')+'</tr></thead><tbody>'+
  report.rows.map(row=>'<tr>'+report.columns.map(c=>'<td>'+xml(display(row[c.key],c))+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>لا توجد نتائج لهذه الفترة والنطاق.</p>')+'</body></html>';
}

function trendPng(geometry:NonNullable<ReturnType<typeof chartGeometry>>){
 const width=555,height=130,stride=width*3+1;
 const pixels=Buffer.alloc(stride*height,255);
 for(let y=0;y<height;y++)pixels[y*stride]=0;
 const paint=(x:number,y:number,color:number[])=>{
  if(x>=0&&x<width&&y>=0&&y<height){const i=y*stride+1+x*3;for(let channel=0;channel<3;channel++)pixels[i+channel]=color[channel];}
 };
 function segment(x:number,y:number,nextX:number,nextY:number,color:number[],radius=0){
  const steps=Math.max(1,Math.ceil(Math.abs(nextX-x)),Math.ceil(Math.abs(nextY-y)));
  for(let i=0;i<=steps;i++){
   const px=Math.round(x+(nextX-x)*i/steps),py=Math.round(y+(nextY-y)*i/steps);
   for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)paint(px+dx,py+dy,color);
  }
 }
 const grid=[222,216,221];
 segment(37,18,37,116,grid);segment(37,116,534,116,grid);if(geometry.countHigh!==null)segment(534,18,534,116,grid);segment(37,geometry.zero,534,geometry.zero,grid);
 for(const line of geometry.lines){
  const color=line.color.slice(1).match(/../g)!.map(value=>parseInt(value,16));
  let previous:{x:number;y:number}|undefined;
  for(const point of line.points){
   if(point.y===null){previous=undefined;continue;}
   if(previous)segment(previous.x,previous.y,point.x,point.y,color,1);
   else segment(point.x,point.y,point.x,point.y,color,2);
   previous={x:point.x,y:point.y};
  }
 }
 function chunk(type:string,data:Uint8Array){
  const body=Buffer.concat([Buffer.from(type),data]),length=Buffer.alloc(4),checksum=Buffer.alloc(4);
  length.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(body));return Buffer.concat([length,body,checksum]);
 }
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}

function wordParagraph(text:unknown,settings=''){
 return '<w:p><w:pPr><w:bidi/><w:spacing w:after="70"/>'+settings+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:rtl/></w:rPr><w:t xml:space="preserve">'+xml(text)+'</w:t></w:r></w:p>';
}
function wordTable(headers:string[],rows:string[][]){
 const cells=(row:string[],heading=false)=>'<w:tr>'+(heading?'<w:trPr><w:tblHeader/></w:trPr>':'')+row.map(text=>'<w:tc><w:tcPr>'+(heading?'<w:shd w:fill="F6DCE5"/>':'')+'</w:tcPr>'+wordParagraph(text)+'</w:tc>').join('')+'</w:tr>';
 return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(name=>'<w:'+name+' w:val="single" w:sz="4" w:color="E8DEE3"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+headers.map(()=>'<w:gridCol w:w="'+Math.floor(14000/Math.max(1,headers.length))+'"/>').join('')+'</w:tblGrid>'+cells(headers,true)+rows.map(row=>cells(row)).join('')+'</w:tbl>';
}

export function wordDocument(report:Report,logo:Uint8Array,kind='general',query=defaultQuery){
 const {presentation,subtitle}=reportCaption(report,kind,query),{cx,cy}=imageSize(logo);
 const geometry=chartGeometry(presentation);
 const picture=(relationId:string,name:string,id:number,width:number,height:number)=>'<w:p><w:pPr><w:bidi/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="'+width+'" cy="'+height+'"/><wp:docPr id="'+id+'" name="'+xml(name)+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'+imagePicture(relationId)+'</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 const logoMarkup=picture('logo','شعار أمنية',1,cx,cy);
 const metrics=[...presentation.metrics,...presentation.comparisons];
 const footer='<w:ftr xmlns:w="'+wordNs+'"><w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr="PAGE"/></w:p></w:ftr>';
 const trend=geometry?wordParagraph('تطوّر الأداء','<w:keepNext/>')+picture('trend','اتجاه الأداء',2,6400000,1500000)+
  wordParagraph(geometry.lines.map(line=>line.label).join(' · ')+' | '+geometry.first+' — '+geometry.last)+
  wordTable(['الفترة',...geometry.lines.map(line=>line.label)],presentation.series.map(row=>[row.day,...geometry.lines.map(line=>reportValue(row[line.key],line.key==='count'?'number':'money'))])):'';
 const doc='<w:document xmlns:w="'+wordNs+'" xmlns:a="'+drawNs+'" xmlns:r="'+officeRels+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'+logoMarkup+
  wordParagraph(report.title,'<w:pStyle w:val="Title"/><w:keepNext/>')+wordParagraph(subtitle)+wordParagraph('وقت إعداد التقرير '+reportValue(report.at,'time'))+
  (metrics.length?wordTable(['المؤشر','القيمة'],metrics.map(row=>[row.label,row.value])):'')+trend+wordParagraph('تفاصيل التقرير','<w:keepNext/>')+
  (report.rows.length?wordTable(report.columns.map(col=>col.label),report.rows.map(r=>report.columns.map(c=>display(r[c.key],c)))):wordParagraph('لا توجد نتائج لهذه الفترة والنطاق.'))+
  '<w:sectPr><w:footerReference w:type="default" r:id="page"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="800" w:left="720" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr></w:body></w:document>';
 return zip({
  '[Content_Types].xml':contentTypes(override('word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml')+
   override('word/footer1.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml')+override('word/styles.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml')),
  '_rels/.rels':relationships(relation('main','officeDocument','word/document.xml')),
  'word/document.xml':doc,'word/footer1.xml':footer,
  'word/styles.xml':'<w:styles xmlns:w="'+wordNs+'"><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="عنوان التقرير"/><w:rPr><w:b/><w:color w:val="D71932"/><w:sz w:val="38"/><w:szCs w:val="38"/></w:rPr></w:style></w:styles>',
  'word/_rels/document.xml.rels':relationships(relation('logo','image','media/logo.png')+relation('page','footer','footer1.xml')+relation('style','styles','styles.xml')+(geometry?relation('trend','image','media/trend.png'):'')),
  'word/media/logo.png':logo,...(geometry?{'word/media/trend.png':trendPng(geometry)}:{}),
 });
}

export async function reportPdf(report:Report,logo:Uint8Array,kind='general',query=defaultQuery,binaryHint=process.env.OOMNIAH_REPORT_CHROME){
 const bins=[binaryHint,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].filter((x):x is string=>!!x);
 let binary='';
 for(const path of bins){try{await access(path);binary=path;break;}catch{/* Try the next installed renderer. */}}
 if(!binary)throw Error('REPORT_PDF_RENDERER_UNAVAILABLE');
 const font=await reportFont();
 const directory=await mkdtemp(join(tmpdir(),'oomniah-report-'));
 try{
  const input=join(directory,'report.html'),output=join(directory,'report.pdf');
  await writeFile(input,printDocument(report,logo,kind,query,font));
  await run(binary,['--headless=new','--disable-gpu','--disable-extensions','--disable-background-networking','--no-first-run','--no-pdf-header-footer','--user-data-dir='+join(directory,'profile'),'--print-to-pdf='+output,input],{windowsHide:true,timeout:60000,maxBuffer:1024*1024});
  const bytes=await readFile(output);
  if(!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('REPORT_PDF_INVALID');
  return bytes;
 }finally{
  const safe=resolve(directory);
  if(safe.startsWith(resolve(tmpdir())+sep)&&safe.split(/[\\/]/).at(-1)?.startsWith('oomniah-report-'))await rm(safe,{recursive:true,force:true,maxRetries:3,retryDelay:150}).catch(()=>{});
 }
}

function reportFont(){return readFile(join(process.cwd(),'public/brand/v1/fonts/IBMPlexSansArabic-Regular.woff2')).catch(()=>null);}
let pdfBusy=false;
async function boundedBody(request:Request){const reader=request.body?.getReader();if(!reader)throw Error('REPORT_INPUT');const chunks:Uint8Array[]=[];let size=0;try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>20000){await reader.cancel();throw Error('REPORT_INPUT');}chunks.push(part.value);}return Buffer.concat(chunks).toString('utf8');}finally{reader.releaseLock();}}

type HostedReportRenderer={asset:(path:string)=>Promise<Uint8Array|null>;pdf:(html:string)=>Promise<Uint8Array>};
export function createReportExportHandler(env:(key:string)=>string|undefined,hosted?:HostedReportRenderer){
 return async(request:Request)=>{
  const origin=env('AUTH_WEB_ORIGIN')??'http://127.0.0.1:5173',url=env('SUPABASE_URL')??'';
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  if(request.method!=='POST'||request.headers.get('origin')!==origin||!gatewayTargetAllowed(env,'AUTH',origin))return Response.json({error:'REPORT_FORBIDDEN'},{status:403,headers});
  try{
   const p=JSON.parse(await boundedBody(request));
   const format=p?.format as ReportFormat;
   if(!['pdf','xlsx','docx','print'].includes(format)||!/^\d{1,19}$/.test(String(p.revision))||!Object.hasOwn(reportKinds,p.kind)
    ||!/^\d{4}-\d{2}-\d{2}$/.test(String(p.from))||!/^\d{4}-\d{2}-\d{2}$/.test(String(p.to))||p.from>=p.to)throw Error('REPORT_INPUT');
   const auth=request.headers.get('authorization')??'';
   if(!/^Bearer [A-Za-z0-9_.-]+$/.test(auth))throw Error('REPORT_FORBIDDEN');
   const query:ReportQuery={...defaultQuery,...p.query};
   const client=createClient(url,env('SUPABASE_ANON_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
   const signal=AbortSignal.any([request.signal,AbortSignal.timeout(85000)]);
   let report:Report|undefined;
   for(let offset=0;offset<25000;offset+=25){
    const r=await client.rpc('oomniah_admin_reports_v2',{p_revision:p.revision,p_from:p.from,p_to:p.to,p_kind:p.kind,p_query:query,p_offset:offset}).abortSignal(signal);
    if(r.error)throw Error('REPORT_FORBIDDEN');
    const page=r.data as Report;
    if(!page||!Array.isArray(page.rows)||!Array.isArray(page.columns))throw Error('REPORT_RESULT');
    if(!report)report={...page,rows:[]};
    report.rows.push(...page.rows.slice(0,25));
    if(!page.more){report.more=false;break;}
    if(offset+25>=25000)throw Error('REPORT_SPLIT_PERIOD');
   }
   if(!report||report.more)throw Error('REPORT_RESULT');
   const logo=hosted?await hosted.asset('/brand/v1/wordmark-red.png'):await readFile(join(process.cwd(),'public/brand/v1/wordmark-red.png'));
   if(!logo)throw Error('REPORT_LOGO_UNAVAILABLE');
   const font=()=>hosted?hosted.asset('/brand/v1/fonts/IBMPlexSansArabic-Regular.woff2'):reportFont();
   if(format==='print')return new Response(printDocument(report,logo,p.kind,query,await font()),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
   let bytes:Uint8Array;
   if(format==='xlsx')bytes=workbook(report,logo,p.kind,query);
   else if(format==='docx')bytes=wordDocument(report,logo,p.kind,query);
   else if(hosted){
    bytes=await hosted.pdf(printDocument(report,logo,p.kind,query,await font()));
    if(Buffer.from(bytes.subarray(0,5)).toString()!=='%PDF-')throw Error('REPORT_PDF_INVALID');
   }else{
    if(pdfBusy)throw Error('REPORT_RENDERER_BUSY');
    pdfBusy=true;
    try{bytes=await reportPdf(report,logo,p.kind,query,env('OOMNIAH_REPORT_CHROME'));}finally{pdfBusy=false;}
   }
   const mimetype={xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf'};
   return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':mimetype[format],'Content-Disposition':'attachment; filename="OOMNIA-report.'+format+'"'}});
  }catch{return Response.json({error:'REPORT_EXPORT_FAILED'},{status:400,headers});}
 };
}
