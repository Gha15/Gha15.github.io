/* Matix question maker, copied from the Android app (app.html: mxCalc + MXML5) so the story games run on the website too. */
function mxCalc(src){
  var s=String(src).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\^/g,'^')
    .replace(/²/g,'^2').replace(/³/g,'^3').replace(/π/g,'pi').replace(/√\s*\(/g,'sqrt(').replace(/√\s*(\d+(?:\.\d+)?)/g,'sqrt($1)')
    .replace(/,/g,'');
  var pos=0;
  function peek(){return s[pos];}
  function skip(){while(s[pos]===' ')pos++;}
  function parseExpr(){
    var v=parseTerm();skip();
    while(pos<s.length&&(s[pos]==='+'||s[pos]==='-')){var op=s[pos++];var r=parseTerm();v=op==='+'?v+r:v-r;skip();}
    return v;
  }
  function parseTerm(){
    var v=parseUnary();skip();
    while(pos<s.length&&(s[pos]==='*'||s[pos]==='/'||s[pos]==='%')){
      var op=s[pos++];var r=parseUnary();
      if(op==='*')v=v*r;else if(op==='/'){if(r===0)throw new Error('divide by zero');v=v/r;}else v=v%r;
      skip();
    }
    return v;
  }
  function parseUnary(){skip();if(s[pos]==='-'){pos++;return -parseUnary();}if(s[pos]==='+'){pos++;return parseUnary();}return parsePower();}
  function parsePower(){
    var base=parsePrimary();skip();
    if(s[pos]==='^'){pos++;var e=parseUnary();return Math.pow(base,e);}
    return base;
  }
  function parsePrimary(){
    skip();
    if(s[pos]==='('){pos++;var v=parseExpr();skip();if(s[pos]!==')')throw new Error('missing )');pos++;return postfix(v);}
    var fn=/^(sqrt|abs|round|floor|ceil)\(/.exec(s.slice(pos));
    if(fn){pos+=fn[1].length+1;var a=parseExpr();skip();if(s[pos]!==')')throw new Error('missing )');pos++;
      var f={sqrt:Math.sqrt,abs:Math.abs,round:Math.round,floor:Math.floor,ceil:Math.ceil}[fn[1]];return postfix(f(a));}
    if(s.slice(pos,pos+2)==='pi'){pos+=2;return postfix(Math.PI);}
    if(s[pos]==='e'&&!/[0-9.]/.test(s[pos+1]||'')){pos++;return postfix(Math.E);}
    var m=/^\d+(?:\.\d+)?/.exec(s.slice(pos));
    if(!m)throw new Error('unexpected "'+(s[pos]||'end')+'"');
    pos+=m[0].length;
    return postfix(parseFloat(m[0]));
  }
  function postfix(v){skip();if(s[pos]==='%'){pos++;return v/100;}if(s[pos]==='!'){pos++;if(v<0||v%1||v>170)throw new Error('bad factorial');var r=1;for(var i=2;i<=v;i++)r*=i;return r;}return v;}
  var out=parseExpr();skip();
  if(pos<s.length)throw new Error('unexpected "'+s[pos]+'"');
  if(!isFinite(out))throw new Error('not a number');
  return Math.abs(out)<1e-10?0:Math.round(out*1e9)/1e9;
}
function mxGcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){var t=a%b;a=b;b=t;}return a||1;}
function mxFrac(a,b,op,c,d){
  var n,dn;
  if(op==='+'){n=a*d+c*b;dn=b*d;}
  else if(op==='-'){n=a*d-c*b;dn=b*d;}
  else if(op==='*'){n=a*c;dn=b*d;}
  else{n=a*d;dn=b*c;}
  if(dn===0)throw new Error('divide by zero');
  if(dn<0){n=-n;dn=-dn;}
  var g=mxGcd(n,dn);
  return {n:n/g,d:dn/g};
}
var MXML5=(function(){
  function ri(a,b){return a+Math.floor(Math.random()*(b-a+1));}
  function pick(a){return a[ri(0,a.length-1)];}
  function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=ri(0,i),t=a[i];a[i]=a[j];a[j]=t;}return a;}
  function gcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){var t=b;b=a%b;a=t;}return a||1;}
  function fr(n,d){var g=gcd(n,d);n/=g;d/=g;if(d<0){n=-n;d=-d;}return d===1?String(n):n+'/'+d;}
  function nstr(n){return String(Math.round(n*1e6)/1e6).replace('-','\u2212');}
  function calc(s){try{var v=mxCalc(s);return (typeof v==='number'&&isFinite(v))?v:null;}catch(e){return null;}}

  /* build four distinct numeric choices around the right answer */
  function numChoices(ans,cands){
    var out=[String(ans)],seen={};seen[String(ans)]=1;
    (cands||[]).forEach(function(c){
      if(typeof c!=='number'||!isFinite(c))return;
      c=Math.round(c*1e6)/1e6;var k=String(c);
      if(seen[k]||out.length>=4)return;
      seen[k]=1;out.push(k);
    });
    var step=1,sign=1,guard=0;
    while(out.length<4&&guard++<40){
      var c2=Math.round((ans+sign*step)*1e6)/1e6,k2=String(c2);
      if(!seen[k2]&&(ans<0||c2>=0)){seen[k2]=1;out.push(k2);}
      if(sign===1)sign=-1;else{sign=1;step++;}
    }
    return shuffle(out);
  }
  function strChoices(ans,cands){
    var out=[ans];
    (cands||[]).forEach(function(c){c=String(c);if(out.indexOf(c)<0&&out.length<4)out.push(c);});
    return shuffle(out);
  }
  function Q(t,p,q,a,o){
    o=o||{};
    return {t:t,p:p,q:q,a:String(a),type:o.type||'mc',ch:o.ch||null,hint:o.hint||'',why:o.why||'',lvl:o.lvl||1};
  }
  function numQ(t,p,q,ans,L,o){
    o=o||{};
    var useChoices=(o.type!=='num');
    return Q(t,p,q,ans,{type:useChoices?'mc':'num',ch:useChoices?numChoices(ans,o.cands):null,hint:o.hint,why:o.why,lvl:L});
  }
  function wantNum(L){return L>=3&&Math.random()<0.45;}

  /* ---------------- generators ---------------- */
  var G={};
  G.arith=function(L){
    var k,a,b,ans;
    if(L===1){
      k=ri(0,2);
      if(k===0){a=ri(3,19);b=ri(3,19);ans=a+b;return numQ('arith','What is','<b>'+a+' + '+b+'</b> ?',ans,1,{cands:[ans+1,ans-1,ans+10,ans-10],hint:'Add the tens first, then the ones.',why:a+' + '+b+' = '+ans+'. Split it up: '+a+' + '+b+'.'});}
      if(k===1){a=ri(12,40);b=ri(2,a-1);ans=a-b;return numQ('arith','What is','<b>'+a+' \u2212 '+b+'</b> ?',ans,1,{cands:[ans+1,ans-1,ans+10,b-a>0?b-a:ans+2],hint:'Count back from '+a+'.',why:a+' \u2212 '+b+' = '+ans+'. Check by adding back: '+ans+' + '+b+' = '+a+'.'});}
      a=ri(2,10);b=ri(2,10);ans=a*b;
      return numQ('arith','What is','<b>'+a+' \u00D7 '+b+'</b> ?',ans,1,{cands:[ans+a,ans-a,ans+b,ans-b],hint:'Think of '+a+' groups of '+b+'.',why:a+' groups of '+b+' make '+ans+'.'});
    }
    if(L===2){
      k=ri(0,3);
      if(k===0){a=ri(26,89);b=ri(18,69);ans=a+b;return numQ('arith','What is','<b>'+a+' + '+b+'</b> ?',ans,2,{cands:[ans+10,ans-10,ans+1,ans-1],hint:'Add the ones first. Carry if it goes past 9!',why:a+' + '+b+' = '+ans+'. Ones add up, carry the extra ten.'});}
      if(k===1){a=ri(60,99);b=ri(21,a-12);ans=a-b;return numQ('arith','What is','<b>'+a+' \u2212 '+b+'</b> ?',ans,2,{cands:[ans+10,ans-10,ans+2,ans-2],hint:'Take away the tens, then the ones.',why:a+' \u2212 '+b+' = '+ans+'. Check: '+ans+' + '+b+' = '+a+'.'});}
      if(k===2){a=ri(6,12);b=ri(6,12);ans=a*b;return numQ('arith','What is','<b>'+a+' \u00D7 '+b+'</b> ?',ans,2,{cands:[ans+a,ans-a,ans+b,ans-b],hint:'Break it up: '+a+' \u00D7 '+b+' = 10\u00D7'+b+' + '+(a-10>0?(a-10)+'\u00D7'+b:'\u2026'),why:a+' \u00D7 '+b+' = '+ans+'.'});}
      b=ri(3,12);ans=ri(4,12);a=b*ans;
      return numQ('arith','What is','<b>'+a+' \u00F7 '+b+'</b> ?',ans,2,{cands:[ans+1,ans-1,ans+2,b],hint:'How many '+b+'s fit into '+a+'?',why:b+' \u00D7 '+ans+' = '+a+', so '+a+' \u00F7 '+b+' = '+ans+'.'});
    }
    k=ri(0,3);
    if(k===0){a=ri(120,899);b=ri(3,9);ans=a*b;return numQ('arith','What is','<b>'+a+' \u00D7 '+b+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans+b*10,ans-b*10,ans+100,ans-100],hint:'Split '+a+' into hundreds, tens and ones.',why:a+' \u00D7 '+b+' = '+ans+'. Multiply each part of '+a+' by '+b+' and add.'});}
    if(k===1){a=ri(12,29);b=ri(11,19);ans=a*b;return numQ('arith','What is','<b>'+a+' \u00D7 '+b+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans+10,ans-10,ans+a,ans-b],hint:a+' \u00D7 '+b+' = '+a+' \u00D7 10 + '+a+' \u00D7 '+(b-10),why:a+' \u00D7 10 = '+(a*10)+' and '+a+' \u00D7 '+(b-10)+' = '+(a*(b-10))+'. Total '+ans+'.'});}
    if(k===2){b=ri(6,12);ans=ri(12,45);a=b*ans;return numQ('arith','What is','<b>'+a+' \u00F7 '+b+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans+1,ans-1,ans+10,ans-10],hint:'Try '+b+' \u00D7 10 first, then see what is left.',why:b+' \u00D7 '+ans+' = '+a+'.'});}
    a=ri(250,899);b=ri(120,799);var plus=Math.random()<0.5;
    if(!plus&&b>a){var tmp=a;a=b;b=tmp;}
    ans=plus?a+b:a-b;
    return numQ('arith','What is','<b>'+a+(plus?' + ':' \u2212 ')+b+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans+100,ans-100,ans+10,ans-10],hint:'Work from the right: ones, tens, then hundreds.',why:'Line the digits up in columns: '+a+(plus?' + ':' \u2212 ')+b+' = '+ans+'.'});
  };

  G.frac=function(L){
    var d,a,b,ans,k,x,y;
    if(L===1){
      k=ri(0,2);
      if(k===0){d=ri(2,5);x=d*ri(2,6);ans=x/d;return numQ('frac','What is','<b>1/'+d+'</b> of <b>'+x+'</b> ?',ans,1,{cands:[x-d,x*d,d,ans+1],hint:'Share '+x+' equally into '+d+' groups.',why:'1/'+d+' of '+x+' means '+x+' \u00F7 '+d+' = '+ans+'.'});}
      if(k===1){d=ri(7,12);a=ri(1,3);b=ri(1,3);ans=fr(a+b,d);
        return Q('frac','What is','<b>'+a+'/'+d+' + '+b+'/'+d+'</b> ?',ans,{ch:strChoices(ans,[fr(a+b,d*2),fr(a*b,d),fr(a+b,d+d),(a+b+1)+'/'+d,(a+b)+'/'+(d+1)]),hint:'Same bottom number? Just add the tops.',why:'The denominators match, so add the numerators: '+a+' + '+b+' = '+(a+b)+'. Answer '+ans+'.',lvl:1});}
      d=ri(4,9);a=ri(1,d-1);b=ri(1,d-1);while(b===a)b=ri(1,d-1);
      var big=Math.max(a,b)+'/'+d,small=Math.min(a,b)+'/'+d;
      return Q('frac','Which fraction is','<b>bigger</b>: <b>'+a+'/'+d+'</b> or <b>'+b+'/'+d+'</b> ?',big,{ch:strChoices(big,[small,'They are equal']),hint:'Same bottom number: the bigger top wins.',why:'The pieces are the same size ('+d+'ths), so '+big+' has more pieces.',lvl:1});
    }
    if(L===2){
      k=ri(0,2);
      if(k===0){var p=pick([1,2,3,3,5,5,7]),q2=pick([2,3,4,5,8,9]);if(p>=q2)p=1;while(gcd(p,q2)!==1)q2++;var g=pick([2,3,4,5]);
        ans=fr(p,q2);return Q('frac','Simplify','<b>'+(p*g)+'/'+(q2*g)+'</b> to its simplest form.',ans,{ch:strChoices(ans,[(p*g/(g>3?g-3:1))+'/'+(q2*g/(g>3?g-3:1)),fr(p+1,q2),fr(p,q2+1),(p*g)+'/'+(q2*g+g)]),hint:'Divide the top and bottom by the same number.',why:'Divide top and bottom by '+g+': '+(p*g)+'/'+(q2*g)+' = '+ans+'.',lvl:2});}
      if(k===1){b=pick([2,3,4,5]);var kk=pick([2,3,4]);d=b*kk;a=1;var c=ri(1,d-1);var r=mxFrac(a,b,'+',c,d);ans=fr(r.n,r.d);
        return Q('frac','What is','<b>'+a+'/'+b+' + '+c+'/'+d+'</b> ?',ans,{ch:strChoices(ans,[fr(a+c,b+d),fr(a+c,d),fr(a+c,b),fr(r.n+1,r.d)]),hint:'Make the bottoms match first (use '+d+').',why:a+'/'+b+' = '+kk+'/'+d+', so '+kk+'/'+d+' + '+c+'/'+d+' = '+(kk+c)+'/'+d+' = '+ans+'.',lvl:2});}
      d=ri(3,6);x=d*ri(2,5);a=ri(2,d-1);ans=x/d*a;
      return numQ('frac','What is','<b>'+a+'/'+d+'</b> of <b>'+x+'</b> ?',ans,2,{cands:[x/d,ans+d,ans-a,x*a],hint:'Find 1/'+d+' first, then multiply by '+a+'.',why:'1/'+d+' of '+x+' = '+(x/d)+'; times '+a+' = '+ans+'.'});
    }
    var b2=pick([3,4,5,6]),d2=pick([3,4,5,6,8]);while(d2===b2)d2=pick([3,4,5,6,8]);
    var a2=ri(1,b2-1),c2=ri(1,d2-1);k=ri(0,2);
    if(k===0){var s=mxFrac(a2,b2,'+',c2,d2);ans=fr(s.n,s.d);
      return Q('frac','What is','<b>'+a2+'/'+b2+' + '+c2+'/'+d2+'</b> ?',ans,{ch:strChoices(ans,[fr(a2+c2,b2+d2),fr(a2+c2,b2*d2),fr(a2*c2,b2*d2),fr(s.n+1,s.d)]),hint:'Common denominator: '+(b2*d2)+' always works.',why:'Use '+(b2*d2)+' as the bottom: '+(a2*d2)+'/'+(b2*d2)+' + '+(c2*b2)+'/'+(b2*d2)+' = '+ans+'.',lvl:3});}
    if(k===1){var m=mxFrac(a2,b2,'*',c2,d2);ans=fr(m.n,m.d);
      return Q('frac','What is','<b>'+a2+'/'+b2+' \u00D7 '+c2+'/'+d2+'</b> ?',ans,{ch:strChoices(ans,[fr(a2+c2,b2+d2),fr(a2*d2,b2*c2),fr(a2*c2,b2+d2),fr(m.n+1,m.d)]),hint:'Multiply the tops, multiply the bottoms.',why:'('+a2+'\u00D7'+c2+') / ('+b2+'\u00D7'+d2+') = '+(a2*c2)+'/'+(b2*d2)+' = '+ans+'.',lvl:3});}
    var dv=mxFrac(a2,b2,'/',c2,d2);ans=fr(dv.n,dv.d);
    return Q('frac','What is','<b>'+a2+'/'+b2+' \u00F7 '+c2+'/'+d2+'</b> ?',ans,{ch:strChoices(ans,[fr(a2*c2,b2*d2),fr(b2*c2,a2*d2),fr(a2+d2,b2+c2),fr(dv.n+1,dv.d)]),hint:'Keep, flip, multiply: flip the second fraction.',why:'Dividing is multiplying by the flip: '+a2+'/'+b2+' \u00D7 '+d2+'/'+c2+' = '+ans+'.',lvl:3});
  };

  G.dec=function(L){
    var k,p,n,ans,a,b;
    if(L===1){
      k=ri(0,2);
      if(k===0){p=pick([10,50,25,20]);n=pick([20,40,60,80,100,200]);ans=p*n/100;return numQ('dec','What is','<b>'+p+'%</b> of <b>'+n+'</b> ?',ans,1,{cands:[ans*2,ans/2,p,n-ans],hint:p===50?'50% means half.':(p===10?'10% means divide by 10.':(p===25?'25% means a quarter.':'20% means a fifth.')),why:p+'% of '+n+' = '+ans+'.'});}
      if(k===1){a=ri(1,9)/10;b=ri(1,9)/10;ans=Math.round((a+b)*10)/10;return numQ('dec','What is','<b>'+a+' + '+b+'</b> ?',ans,1,{cands:[ans+0.1,ans-0.1,ans*10,ans+1],hint:'Line the decimal points up and add like normal.',why:a+' + '+b+' = '+ans+'.'});}
      a=pick([0.5,0.25,0.75,0.1]);var fm={'0.5':'1/2','0.25':'1/4','0.75':'3/4','0.1':'1/10'};
      return Q('dec','Which fraction equals','<b>'+a+'</b> ?',fm[a],{ch:strChoices(fm[a],['1/5','2/3','1/3','3/10','1/8'].filter(function(z){return z!==fm[a];}).slice(0,3)),hint:'Say it out loud: "'+a+'" as a part of 1.',why:a+' = '+fm[a]+'.',lvl:1});
    }
    if(L===2){
      k=ri(0,2);
      if(k===0){p=pick([5,15,20,30,40,60,75]);n=pick([20,40,60,80,120,200]);ans=p*n/100;return numQ('dec','What is','<b>'+p+'%</b> of <b>'+n+'</b> ?',ans,2,{cands:[ans*2,ans/2,p+n,ans+10],hint:'Find 10% first, then build up.',why:p+'% of '+n+' = '+n+' \u00D7 '+p+'/100 = '+ans+'.'});}
      if(k===1){a=ri(105,899)/100;b=ri(105,899)/100;var pl=Math.random()<0.5;if(!pl&&b>a){var t=a;a=b;b=t;}ans=Math.round((pl?a+b:a-b)*100)/100;return numQ('dec','What is','<b>'+a.toFixed(2)+(pl?' + ':' \u2212 ')+b.toFixed(2)+'</b> ?',ans,2,{cands:[ans+0.1,ans-0.1,ans+1,ans-1],hint:'Line up the decimal points first.',why:'Column method with decimal points lined up gives '+ans+'.'});}
      var fd=pick([[1,2,0.5],[3,4,0.75],[1,4,0.25],[1,5,0.2],[2,5,0.4],[3,5,0.6],[1,8,0.125]]);
      return numQ('dec','Write as a decimal:','<b>'+fd[0]+'/'+fd[1]+'</b>',fd[2],2,{cands:[fd[1]/10,fd[0]/10,fd[2]*10,1-fd[2]],hint:'Divide the top by the bottom.',why:fd[0]+' \u00F7 '+fd[1]+' = '+fd[2]+'.'});
    }
    k=ri(0,3);
    if(k===0){p=pick([15,35,45,65,80,12]);n=pick([40,60,80,120,200,300]);ans=Math.round(p*n)/100;return numQ('dec','What is','<b>'+p+'%</b> of <b>'+n+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans*2,ans/2,ans+10,ans-5],hint:'10% + 5% pieces: build the percent from easy parts.',why:n+' \u00D7 '+p+' \u00F7 100 = '+ans+'.'});}
    if(k===1){n=pick([40,60,80,120,200]);p=pick([10,20,25,30,40]);ans=n-n*p/100;return numQ('dec','A <b>$'+n+'</b> game is <b>'+p+'% off</b>. What is','the new price?',ans,3,{type:wantNum(3)?'num':'mc',cands:[n*p/100,n+n*p/100,ans+10,ans-10],hint:'Take the discount off the original price.',why:p+'% of '+n+' = '+(n*p/100)+'. '+n+' \u2212 '+(n*p/100)+' = '+ans+'.'});}
    if(k===2){var w=pick([20,40,50,80,200]),pc=pick([10,25,50,75,20,40]);var part=w*pc/100;return numQ('dec','<b>'+part+'</b> is what percent of <b>'+w+'</b> ?','',pc,3,{type:wantNum(3)?'num':'mc',cands:[pc+5,pc-5,part,100-pc],hint:'Divide the part by the whole, then \u00D7 100.',why:part+' \u00F7 '+w+' = '+(part/w)+' = '+pc+'%.'});}
    a=pick([1.5,2.5,0.5,1.2,0.4,0.6]);b=pick([0.2,0.4,0.5,3,4,6]);ans=Math.round(a*b*100)/100;
    return numQ('dec','What is','<b>'+a+' \u00D7 '+b+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[ans*10,ans/10,ans+0.1,ans-0.1],hint:'Multiply ignoring the dots, then count decimal places.',why:a+' \u00D7 '+b+' = '+ans+'.'});
  };

  G.neg=function(L){
    var a,b,c,ans,k,q;
    function np(n){return n<0?'(\u2212'+(-n)+')':String(n);}
    if(L===1){
      k=ri(0,2);
      if(k===0){a=-ri(1,8);b=ri(2,12);ans=a+b;q=a<0?'\u2212'+(-a)+' + '+b:a+' + '+b;return numQ('neg','What is','<b>'+q+'</b> ?',ans,1,{cands:[ans+2*Math.abs(a),-ans,ans-1,ans+1],hint:'Picture a thermometer: start at '+a+' and go up '+b+'.',why:'Starting at '+a+', moving up '+b+' lands on '+ans+'.'});}
      if(k===1){a=ri(2,8);b=ri(a+1,a+9);ans=a-b;return numQ('neg','What is','<b>'+a+' \u2212 '+b+'</b> ?',ans,1,{cands:[b-a,ans-2,ans+2,-(a+b)],hint:'Going below zero is allowed!',why:a+' \u2212 '+b+' = '+nstr(ans)+'. You pass zero and keep going.'});}
      a=-ri(2,9);b=-ri(2,9);ans=a+b;
      return numQ('neg','What is','<b>'+np(a)+' + '+np(b)+'</b> ?',ans,1,{cands:[-ans,ans+2,ans-2,Math.abs(a)-Math.abs(b)],hint:'Two debts make a bigger debt.',why:'Both are negative, so they add up to '+nstr(ans)+'.'});
    }
    if(L===2){
      k=ri(0,2);
      if(k===0){a=-ri(2,9);b=-ri(2,9);ans=a-b;return numQ('neg','What is','<b>'+np(a)+' \u2212 '+np(b)+'</b> ?',ans,2,{cands:[a+b,-ans,ans+2,ans-2],hint:'Subtracting a negative is adding a positive.',why:'\u2212 \u2212 turns into +, so '+a+' + '+(-b)+' = '+nstr(ans)+'.'});}
      if(k===1){a=-ri(2,9);b=ri(2,9);ans=a*b;return numQ('neg','What is','<b>'+np(a)+' \u00D7 '+b+'</b> ?',ans,2,{cands:[-ans,ans+b,ans-b,a+b],hint:'Negative \u00D7 positive = negative.',why:Math.abs(a)+' \u00D7 '+b+' = '+Math.abs(ans)+', and the sign is negative.'});}
      b=ri(2,8);ans=-ri(2,9);a=b*ans;
      return numQ('neg','What is','<b>'+np(a)+' \u00F7 '+b+'</b> ?',ans,2,{cands:[-ans,ans-1,ans+1,a+b],hint:'Same sign rules as multiplying.',why:Math.abs(a)+' \u00F7 '+b+' = '+Math.abs(ans)+'; negative \u00F7 positive = negative.'});
    }
    k=ri(0,2);
    if(k===0){a=-ri(2,9);b=-ri(2,9);ans=a*b;return numQ('neg','What is','<b>'+np(a)+' \u00D7 '+np(b)+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[-ans,ans+a,a+b,ans-b],hint:'Negative \u00D7 negative = positive.',why:'The two minus signs cancel: '+Math.abs(a)+' \u00D7 '+Math.abs(b)+' = '+ans+'.'});}
    if(k===1){a=ri(2,6);b=-ri(2,6);c=ri(2,9);ans=a+b*c;q=a+' + '+np(b)+' \u00D7 '+c;return numQ('neg','What is','<b>'+q+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[(a+b)*c,-ans,ans+c,ans-c],hint:'Multiply first, then add.',why:np(b)+' \u00D7 '+c+' = '+(b*c)+', then '+a+' + '+np(b*c)+' = '+nstr(ans)+'.'});}
    a=-ri(3,9);b=-ri(2,5);c=ri(2,6);ans=a-b*c;
    return numQ('neg','What is','<b>'+np(a)+' \u2212 '+np(b)+' \u00D7 '+c+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[(a-b)*c,-ans,ans+c,ans-c],hint:'Do the multiplication before the subtraction.',why:np(b)+' \u00D7 '+c+' = '+(b*c)+'. Then '+a+' \u2212 '+np(b*c)+' = '+nstr(ans)+'.'});
  };

  G.ops=function(L){
    var a,b,c,d,disp,calcS,naive,ans,k,tries=0;
    for(;;){
      tries++;
      if(L===1){
        k=ri(0,1);a=ri(2,9);b=ri(2,6);c=ri(2,6);
        if(k===0){disp=a+' + '+b+' \u00D7 '+c;calcS=a+'+'+b+'*'+c;naive=(a+b)*c;}
        else{a=ri(20,40);disp=a+' \u2212 '+b+' \u00D7 '+c;calcS=a+'-'+b+'*'+c;naive=(a-b)*c;}
      }else if(L===2){
        k=ri(0,2);a=ri(2,9);b=ri(2,9);c=ri(2,6);d=ri(1,9);
        if(k===0){disp='('+a+' + '+b+') \u00D7 '+c+' \u2212 '+d;calcS='('+a+'+'+b+')*'+c+'-'+d;naive=a+b*c-d;}
        else if(k===1){a=ri(20,50);disp=a+' \u2212 '+b+' \u00D7 '+c+' + '+d;calcS=a+'-'+b+'*'+c+'+'+d;naive=(a-b)*c+d;}
        else{b=c*ri(2,6);disp=a+' + '+b+' \u00F7 '+c+' \u00D7 '+d;calcS=a+'+'+b+'/'+c+'*'+d;naive=(a+b)/c*d;}
      }else{
        k=ri(0,2);a=ri(2,9);b=ri(2,4);c=ri(2,5);d=ri(2,6);
        if(k===0){disp=a+' + '+b+'\u00B2 \u00D7 '+c+' \u2212 '+d;calcS=a+'+'+b+'^2*'+c+'-'+d;naive=((a+b)*(a+b)*c)-d;}
        else if(k===1){var e=ri(2,5);disp='('+a+' + '+b+')\u00B2 \u00F7 '+'('+e+' \u2212 1)';calcS='('+a+'+'+b+')^2/('+e+'-1)';naive=(a+b*b)/e-1;}
        else{b=ri(2,5);disp=d+' \u00D7 ('+a+' \u2212 '+b+') + '+c+'\u00B3 \u00F7 '+c;calcS=d+'*('+a+'-'+b+')+'+c+'^3/'+c;naive=d*a-b+c*c*c/c;}
      }
      ans=calc(calcS);
      if(ans!==null&&ans===Math.round(ans)&&ans>=0&&ans<400&&naive!==ans&&Math.round(naive)===naive)break;
      if(tries>60){a=3;b=4;c=2;disp='3 + 4 \u00D7 2';ans=11;naive=14;break;}
    }
    return numQ('ops','What is','<b>'+disp+'</b> ?',ans,L,{type:L===3&&wantNum(3)?'num':'mc',cands:[naive,ans+1,ans-1,ans+2],hint:'B\u2192E\u2192M/D\u2192A/S: brackets, powers, then \u00D7 \u00F7, then + \u2212.',why:'Follow the order: brackets, powers, \u00D7 \u00F7, then + \u2212. The result is '+ans+' (going left-to-right would wrongly give '+nstr(naive)+').'});
  };

  G.alg=function(L){
    var x,a,b,c,k,rhs;
    if(L===1){
      k=ri(0,2);x=ri(2,15);
      if(k===0){b=ri(2,12);return numQ('alg','Find','<b>x</b> if <b>x + '+b+' = '+(x+b)+'</b>',x,1,{cands:[x+b,x-1,x+1,x+2*b],hint:'Undo the + '+b+' by taking away '+b+'.',why:'x = '+(x+b)+' \u2212 '+b+' = '+x+'.'});}
      if(k===1){b=ri(2,12);return numQ('alg','Find','<b>x</b> if <b>x \u2212 '+b+' = '+x+'</b>',x+b,1,{cands:[x,x-b,x+b+1,x+b-1],hint:'Undo the \u2212 '+b+' by adding '+b+'.',why:'x = '+x+' + '+b+' = '+(x+b)+'.'});}
      a=ri(2,9);return numQ('alg','Find','<b>x</b> if <b>'+a+'x = '+(a*x)+'</b>',x,1,{cands:[a*x,x+1,x-1,a*x-a],hint:'x is multiplied by '+a+'. Divide both sides by '+a+'.',why:'x = '+(a*x)+' \u00F7 '+a+' = '+x+'.'});
    }
    if(L===2){
      k=ri(0,2);x=ri(2,12);
      if(k===0){a=ri(2,6);b=ri(1,12);rhs=a*x+b;return numQ('alg','Find','<b>x</b> if <b>'+a+'x + '+b+' = '+rhs+'</b>',x,2,{cands:[rhs-b,(rhs+b)/a,x+1,x-1],hint:'Undo the + '+b+' first, then divide by '+a+'.',why:rhs+' \u2212 '+b+' = '+(a*x)+', and '+(a*x)+' \u00F7 '+a+' = '+x+'.'});}
      if(k===1){a=ri(2,6);b=ri(1,10);rhs=a*x-b;if(rhs<1){x+=b;rhs=a*x-b;}return numQ('alg','Find','<b>x</b> if <b>'+a+'x \u2212 '+b+' = '+rhs+'</b>',x,2,{cands:[(rhs-b)/a,rhs+b,x+1,x-1],hint:'Add '+b+' to both sides, then divide by '+a+'.',why:rhs+' + '+b+' = '+(a*x)+', and '+(a*x)+' \u00F7 '+a+' = '+x+'.'});}
      a=ri(2,5);x=a*ri(2,5);b=ri(1,6);rhs=x/a+b;
      return numQ('alg','Find','<b>x</b> if <b>x/'+a+' + '+b+' = '+rhs+'</b>',x,2,{cands:[rhs-b,x/a,x+a,x-a],hint:'Undo +'+b+', then undo \u00F7'+a+' by multiplying.',why:rhs+' \u2212 '+b+' = '+(x/a)+', and \u00D7 '+a+' gives '+x+'.'});
    }
    k=ri(0,2);x=ri(2,12);
    if(k===0){a=ri(3,6);c=ri(1,a-1);b=ri(1,9);var d2=b+(a-c)*x;return numQ('alg','Find','<b>x</b> if <b>'+a+'x + '+b+' = '+(c===1?'':c)+'x + '+d2+'</b>',x,3,{type:wantNum(3)?'num':'mc',cands:[x+1,x-1,d2-b,(d2-b)/(a+c)],hint:'Collect the x terms on one side first.',why:'Subtract '+c+'x and '+b+': '+(a-c)+'x = '+(d2-b)+', so x = '+x+'.'});}
    if(k===1){a=ri(2,5);b=ri(1,7);rhs=a*(x+b);return numQ('alg','Find','<b>x</b> if <b>'+a+'(x + '+b+') = '+rhs+'</b>',x,3,{type:wantNum(3)?'num':'mc',cands:[x+b,rhs/a,x+1,x-1],hint:'Divide both sides by '+a+' first.',why:rhs+' \u00F7 '+a+' = '+(x+b)+', then subtract '+b+': x = '+x+'.'});}
    a=ri(2,5);b=ri(2,9);rhs=a*x-b*2;if(rhs<1){x+=3;rhs=a*x-b*2;}
    return numQ('alg','Find','<b>x</b> if <b>'+a+'x \u2212 '+(b*2)+' = '+rhs+'</b>',x,3,{type:wantNum(3)?'num':'mc',cands:[(rhs-b*2)/a,x+1,x-1,rhs+b],hint:'Add '+(b*2)+' to both sides, then divide.',why:'x = ('+rhs+' + '+(b*2)+') \u00F7 '+a+' = '+x+'.'});
  };

  G.geo=function(L){
    var w,h,k,ans,r,tr3;
    if(L===1){
      k=ri(0,2);
      if(k===0){w=ri(3,12);h=ri(2,w);ans=w*h;return numQ('geo','A rectangle is','<b>'+w+' by '+h+'</b>. What is its <b>area</b>?',ans,1,{cands:[2*(w+h),w+h,ans+w,ans-h],hint:'Area = length \u00D7 width.',why:'Area = '+w+' \u00D7 '+h+' = '+ans+'.'});}
      if(k===1){w=ri(3,12);h=ri(2,12);ans=2*(w+h);return numQ('geo','A rectangle is','<b>'+w+' by '+h+'</b>. What is its <b>perimeter</b>?',ans,1,{cands:[w*h,w+h,ans+2,ans-2],hint:'Walk all the way around: two lengths and two widths.',why:'Perimeter = 2 \u00D7 ('+w+' + '+h+') = '+ans+'.'});}
      var a1=ri(30,80),a2=ri(30,80);ans=180-a1-a2;
      return numQ('geo','A triangle has angles <b>'+a1+'\u00B0</b> and <b>'+a2+'\u00B0</b>. The third angle is','?',ans,1,{cands:[360-a1-a2,ans+10,ans-10,a1+a2],hint:'Angles in a triangle add up to 180\u00B0.',why:'180 \u2212 '+a1+' \u2212 '+a2+' = '+ans+'.'});
    }
    if(L===2){
      k=ri(0,2);
      if(k===0){w=2*ri(3,10);h=ri(3,12);ans=w*h/2;return numQ('geo','A triangle has base <b>'+w+'</b> and height <b>'+h+'</b>. Its','<b>area</b> is?',ans,2,{cands:[w*h,w+h,ans+h,ans-w/2],hint:'Triangle = half of base \u00D7 height.',why:'\u00BD \u00D7 '+w+' \u00D7 '+h+' = '+ans+'.'});}
      if(k===1){r=pick([2,3,4,5,10]);ans=Math.round(3.14*r*r*100)/100;return numQ('geo','Circle with radius <b>'+r+'</b>. Area? (use \u03C0 = 3.14)','',ans,2,{cands:[Math.round(3.14*2*r*100)/100,Math.round(3.14*r*100)/100,r*r,Math.round(3.14*r*r*2*100)/100],hint:'Area = \u03C0 \u00D7 r \u00D7 r.',why:'3.14 \u00D7 '+r+' \u00D7 '+r+' = '+ans+'.'});}
      var s=ri(30,150);ans=180-s;
      return numQ('geo','Two angles on a straight line. One is <b>'+s+'\u00B0</b>. The other is','?',ans,2,{cands:[90-s>0?90-s:s+10,360-s,ans+10,ans-10],hint:'A straight line is 180\u00B0.',why:'180 \u2212 '+s+' = '+ans+'.'});
    }
    k=ri(0,2);
    if(k===0){tr3=pick([[3,4,5],[5,12,13],[8,15,17],[6,8,10],[9,12,15]]);var miss=ri(0,1)?2:0;
      if(miss===2){return numQ('geo','Right triangle, legs <b>'+tr3[0]+'</b> and <b>'+tr3[1]+'</b>. The <b>hypotenuse</b> is','?',tr3[2],3,{type:wantNum(3)?'num':'mc',cands:[tr3[0]+tr3[1],tr3[2]+1,tr3[2]-1,tr3[1]],hint:'a\u00B2 + b\u00B2 = c\u00B2.',why:tr3[0]+'\u00B2 + '+tr3[1]+'\u00B2 = '+(tr3[0]*tr3[0]+tr3[1]*tr3[1])+', so c = '+tr3[2]+'.'});}
      return numQ('geo','Right triangle: hypotenuse <b>'+tr3[2]+'</b>, one leg <b>'+tr3[0]+'</b>. The other leg is','?',tr3[1],3,{type:wantNum(3)?'num':'mc',cands:[tr3[2]-tr3[0],tr3[1]+1,tr3[1]-1,tr3[2]+tr3[0]],hint:'b\u00B2 = c\u00B2 \u2212 a\u00B2.',why:tr3[2]+'\u00B2 \u2212 '+tr3[0]+'\u00B2 = '+(tr3[1]*tr3[1])+', so the leg is '+tr3[1]+'.'});}
    if(k===1){r=pick([5,7,10,20]);ans=Math.round(2*3.14*r*100)/100;return numQ('geo','Circle with radius <b>'+r+'</b>. <b>Circumference</b>? (\u03C0 = 3.14)','',ans,3,{type:wantNum(3)?'num':'mc',cands:[Math.round(3.14*r*r*100)/100,Math.round(3.14*r*100)/100,r*2,ans+10],hint:'C = 2 \u00D7 \u03C0 \u00D7 r.',why:'2 \u00D7 3.14 \u00D7 '+r+' = '+ans+'.'});}
    var l=ri(3,9),wd=ri(2,6),ht=ri(2,6);ans=l*wd*ht;
    return numQ('geo','A box is <b>'+l+' \u00D7 '+wd+' \u00D7 '+ht+'</b>. Its <b>volume</b> is','?',ans,3,{type:wantNum(3)?'num':'mc',cands:[2*(l*wd+wd*ht+l*ht),l+wd+ht,l*wd,ans+l],hint:'Volume = length \u00D7 width \u00D7 height.',why:l+' \u00D7 '+wd+' \u00D7 '+ht+' = '+ans+'.'});
  };

  G.pow=function(L){
    var n,k,ans;
    if(L===1){
      k=ri(0,2);
      if(k===0){n=ri(2,12);ans=n*n;return numQ('pow','What is','<b>'+n+'\u00B2</b> ?',ans,1,{cands:[n*2,ans+n,ans-n,(n+1)*(n+1)],hint:'Squared means times itself.',why:n+'\u00B2 = '+n+' \u00D7 '+n+' = '+ans+'.'});}
      if(k===1){n=ri(2,5);ans=Math.pow(2,n);return numQ('pow','What is','<b>2<sup>'+n+'</sup></b> ?',ans,1,{cands:[2*n,ans+2,ans-2,n*n],hint:'Multiply 2 by itself '+n+' times.',why:'2 doubled '+n+' times is '+ans+'.'});}
      n=ri(2,10);ans=n;return numQ('pow','What is','<b>\u221A'+(n*n)+'</b> ?',ans,1,{cands:[n*n/2,n+1,n-1,n*2],hint:'Which number times itself is '+(n*n)+'?',why:n+' \u00D7 '+n+' = '+(n*n)+', so \u221A'+(n*n)+' = '+n+'.'});
    }
    if(L===2){
      k=ri(0,3);
      if(k===0){n=ri(2,4);var e=ri(3,4);ans=Math.pow(n,e);return numQ('pow','What is','<b>'+n+'<sup>'+e+'</sup></b> ?',ans,2,{cands:[n*e,ans+n,ans-n,Math.pow(n,e-1)],hint:'Multiply '+n+' by itself '+e+' times.',why:Array(e).fill(n).join(' \u00D7 ')+' = '+ans+'.'});}
      if(k===1){n=ri(11,20);return numQ('pow','What is','<b>\u221A'+(n*n)+'</b> ?',n,2,{cands:[n+1,n-1,n*2,n+10],hint:'Think of the square numbers you know.',why:n+' \u00D7 '+n+' = '+(n*n)+'.'});}
      if(k===2){n=ri(2,5);ans=n*n*n;return numQ('pow','What is','<b>'+n+'\u00B3</b> ?',ans,2,{cands:[n*3,n*n,ans+n,ans-n],hint:'Cubed: '+n+' \u00D7 '+n+' \u00D7 '+n+'.',why:n+' \u00D7 '+n+' \u00D7 '+n+' = '+ans+'.'});}
      n=ri(2,4);ans=Math.pow(10,n);return numQ('pow','What is','<b>10<sup>'+n+'</sup></b> ?',ans,2,{cands:[10*n,ans/10,ans*10,n*n],hint:'A 1 followed by '+n+' zeros.',why:'10<sup>'+n+'</sup> = '+ans+'.'});
    }
    k=ri(0,3);
    if(k===0){var a=ri(2,5),b=ri(2,5);ans=a+b;return numQ('pow','<b>3<sup>'+a+'</sup> \u00D7 3<sup>'+b+'</sup> = 3<sup>?</sup></b>','',ans,3,{type:wantNum(3)?'num':'mc',cands:[a*b,ans+1,ans-1,a],hint:'Same base: add the powers.',why:'3<sup>'+a+'</sup> \u00D7 3<sup>'+b+'</sup> = 3<sup>'+a+'+'+b+'</sup> = 3<sup>'+ans+'</sup>.'});}
    if(k===1){var p1=ri(3,10),p2=ri(2,8);ans=p1+p2;return numQ('pow','What is','<b>\u221A'+(p1*p1)+' + \u221A'+(p2*p2)+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[Math.sqrt(p1*p1+p2*p2),ans+1,ans-1,p1*p2],hint:'Take each root separately, then add.',why:p1+' + '+p2+' = '+ans+'.'});}
    if(k===2){n=pick([2,3,5]);return numQ('pow','What is','<b>(\u2212'+n+')\u00B3</b> ?',-Math.pow(n,3),3,{type:wantNum(3)?'num':'mc',cands:[Math.pow(n,3),-n*3,Math.pow(n,2),-Math.pow(n,2)],hint:'An odd number of minus signs stays negative.',why:'(\u2212'+n+')\u00D7(\u2212'+n+')\u00D7(\u2212'+n+') = \u2212'+Math.pow(n,3)+'.'});}
    n=ri(2,9);return numQ('pow','What is','<b>'+n+'<sup>0</sup></b> ?',1,3,{type:wantNum(3)?'num':'mc',cands:[0,n,n*n,-1],hint:'Anything (not zero) to the power 0 is special.',why:'Any number to the power 0 equals 1.'});
  };

  G.stat=function(L){
    var n,m,arr,sum,i,ans,k;
    if(L===1){
      k=ri(0,1);
      if(k===0){m=ri(3,9);n=4;arr=[];sum=0;for(i=0;i<n-1;i++){var v=Math.max(1,m+ri(-3,3));arr.push(v);sum+=v;}var last=m*n-sum;if(last<1){arr[0]+=(1-last);last=1;sum=arr.reduce(function(s,z){return s+z;},0);m=Math.round((sum+last)/n);}
        arr.push(last);sum=arr.reduce(function(s,z){return s+z;},0);if(sum%n){arr[arr.length-1]+=n-(sum%n);sum=arr.reduce(function(s,z){return s+z;},0);}ans=sum/n;arr=shuffle(arr);
        return numQ('stat','What is the <b>mean</b> (average) of','<b>'+arr.join(', ')+'</b> ?',ans,1,{cands:[sum,ans+1,ans-1,Math.max.apply(null,arr)],hint:'Add them all up, then divide by how many there are.',why:arr.join(' + ')+' = '+sum+'; '+sum+' \u00F7 '+n+' = '+ans+'.'});}
      arr=[];for(i=0;i<5;i++)arr.push(ri(2,20));arr=shuffle(arr);var mx=Math.max.apply(null,arr),mn=Math.min.apply(null,arr);
      return numQ('stat','What is the <b>range</b> (biggest \u2212 smallest) of','<b>'+arr.join(', ')+'</b> ?',mx-mn,1,{cands:[mx,mn,mx+mn,mx-mn+1],hint:'Find the biggest and smallest numbers.',why:mx+' \u2212 '+mn+' = '+(mx-mn)+'.'});
    }
    if(L===2){
      k=ri(0,1);
      if(k===0){arr=[];for(i=0;i<5;i++)arr.push(ri(1,20));var srt=arr.slice().sort(function(a,b){return a-b;});ans=srt[2];arr=shuffle(arr);
        return numQ('stat','What is the <b>median</b> (middle number) of','<b>'+arr.join(', ')+'</b> ?',ans,2,{cands:[srt[1],srt[3],arr[2],srt[0]],hint:'Put them in order first, then pick the middle one.',why:'In order: '+srt.join(', ')+'. The middle is '+ans+'.'});}
      var md=ri(2,15),cnt=ri(3,4);arr=[md];for(i=0;i<cnt;i++)arr.push(ri(1,20));while(arr.filter(function(z){return z===md;}).length<2)arr.push(md);
      var other=arr.filter(function(z){return z!==md;});var dup=false;arr.forEach(function(z){if(z!==md&&arr.filter(function(y){return y===z;}).length>=arr.filter(function(y){return y===md;}).length)dup=true;});
      if(dup)arr=[md,md,md,ri(1,9),ri(10,20)];arr=shuffle(arr);
      return numQ('stat','What is the <b>mode</b> (most common) of','<b>'+arr.join(', ')+'</b> ?',md,2,{cands:[Math.max.apply(null,arr),Math.min.apply(null,arr),md+1,md-1],hint:'Which number appears the most?',why:md+' shows up most often.'});
    }
    k=ri(0,1);
    if(k===0){arr=[];for(i=0;i<6;i++)arr.push(ri(1,25));var s2=arr.slice().sort(function(a,b){return a-b;});ans=(s2[2]+s2[3])/2;arr=shuffle(arr);
      return numQ('stat','What is the <b>median</b> of','<b>'+arr.join(', ')+'</b> ?',ans,3,{type:wantNum(3)?'num':'mc',cands:[s2[2],s2[3],(s2[0]+s2[5])/2,ans+0.5],hint:'With an even count, average the two middle numbers.',why:'In order: '+s2.join(', ')+'. Middle two: '+s2[2]+' and '+s2[3]+' \u2192 '+ans+'.'});}
    var tm=ri(4,12),c5=4;arr=[];sum=0;for(i=0;i<c5;i++){var vv=Math.max(1,tm+ri(-4,4));arr.push(vv);sum+=vv;}ans=tm*(c5+1)-sum;
    if(ans<1){arr[0]+=ans-1;sum+=ans-1;ans=1;if(arr[0]<1){arr[0]=1;sum=arr.reduce(function(s,z){return s+z;},0);tm=Math.ceil((sum+ans)/(c5+1));ans=tm*(c5+1)-sum;}}
    return numQ('stat','The mean of 5 numbers is <b>'+tm+'</b>. Four of them are <b>'+arr.join(', ')+'</b>. The fifth is','?',ans,3,{type:wantNum(3)?'num':'mc',cands:[tm,ans+1,ans-1,ans+tm],hint:'Total = mean \u00D7 5. Subtract the numbers you know.',why:tm+' \u00D7 5 = '+(tm*5)+'; minus ('+arr.join('+')+') = '+ans+'.'});
  };

  /* ---------------- topic catalogue ---------------- */
  var TOPICS=[
    {id:'arith',name:'Number Power',emoji:'\uD83D\uDD22',color:'#ec4899',kb:'multiplication',kw:['add','subtract','plus','minus','times','multipl','divid','arithmetic','basic','number','tables','counting']},
    {id:'frac',name:'Fractions',emoji:'\uD83C\uDF55',color:'#f59e0b',kb:'fractions',kw:['fraction','half','quarter','numerator']},
    {id:'dec',name:'Decimals & Percent',emoji:'\uD83D\uDCAF',color:'#10b981',kb:'percentages',kw:['decimal','percent','%','discount']},
    {id:'neg',name:'Negative Numbers',emoji:'\uD83C\uDF21\uFE0F',color:'#38bdf8',kb:'negatives',kw:['negative','integer','below zero','minus numbers']},
    {id:'ops',name:'Order of Operations',emoji:'\uD83E\uDDE9',color:'#8b5cf6',kb:'pemdas',kw:['order of op','pemdas','bodmas','bidmas','brackets']},
    {id:'alg',name:'Algebra',emoji:'\uD83D\uDD0D',color:'#6366f1',kb:'equations',kw:['algebra','equation','solve for','variable','unknown','x and y']},
    {id:'geo',name:'Geometry',emoji:'\uD83D\uDCD0',color:'#14b8a6',kb:'area',kw:['geometry','area','perimeter','shape','angle','triangle','circle','volume','pythag']},
    {id:'pow',name:'Powers & Roots',emoji:'\u26A1',color:'#f97316',kb:'exponents',kw:['power','exponent','root','square','cube','indices']},
    {id:'stat',name:'Averages & Data',emoji:'\uD83D\uDCCA',color:'#ef4444',kb:'mean',kw:['mean','average','median','mode','statistic','data','probab']}
  ];
  var TIPS={
    arith:['Break big sums into friendly pieces: 38 + 27 = 38 + 20 + 7.','Multiply by 10 first, then adjust: 9 \u00D7 7 = 10 \u00D7 7 \u2212 7.','Split numbers into hundreds/tens/ones (partition) and multiply each part.'],
    frac:['A fraction is just \u201Cparts of a whole\u201D \u2014 the bottom says how many parts, the top says how many you have.','To compare or add fractions, give them the same bottom number first.','Multiply tops \u00D7 tops and bottoms \u00D7 bottoms; to divide, keep-flip-multiply.'],
    dec:['10% is the same as dividing by 10 \u2014 build other percents from it.','Percent means \u201Cout of 100\u201D: 35% = 35/100 = 0.35.','Discount: multiply by (100 \u2212 off)/100. 25% off = \u00D7 0.75.'],
    neg:['Think of a thermometer or lift floors \u2014 below zero is just more minus.','Subtracting a negative is the same as adding a positive.','Same signs \u00D7 or \u00F7 \u2192 positive. Different signs \u2192 negative.'],
    ops:['Do the multiplication before the addition: 2 + 3 \u00D7 4 = 14.','Brackets first, then powers, then \u00D7 \u00F7, then + \u2212.','Work left to right inside each level; rewrite the expression after every step.'],
    alg:['Whatever you do to one side of the equals sign, do to the other side.','Undo operations in reverse order: first the + or \u2212, then the \u00D7 or \u00F7.','Get all the x\u2019s on one side, numbers on the other, then divide.'],
    geo:['Perimeter is the walk around, area is the carpet inside.','Triangle area = half of base \u00D7 height; circle area uses \u03C0r\u00B2.','Pythagoras: a\u00B2 + b\u00B2 = c\u00B2 for the longest side c of a right triangle.'],
    pow:['A square is a number times itself \u2014 it really makes a square of dots!','Learn the squares up to 15\u00B2 and cubes up to 5\u00B3 by heart \u2014 they pop up everywhere.','Same base: multiply \u2192 add the powers; anything\u2070 = 1.'],
    stat:['Mean = add everything, divide by how many. It\u2019s the \u201Cfair share\u201D.','Median = the middle value once the numbers are in order.','Missing value? Mean \u00D7 count gives the total \u2014 subtract what you know.']
  };
  var BY={};TOPICS.forEach(function(t){BY[t.id]=t;});

  function make(topic,L){
    L=Math.max(1,Math.min(3,L|0||1));
    var q=G[topic](L);q.lvl=L;q.t=topic;return q;
  }
  /* the "seen" key of a question: its text, with the two sides of a + or × put in order,
     so (−4) + (−7) and (−7) + (−4) count as the same question */
  function seenKey(q){
    var t=String(q.q||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    var m=t.match(/^(.*?)(\(?[\u2212-]?\d+(?:\.\d+)?\)?) ([+\u00D7]) (\(?[\u2212-]?\d+(?:\.\d+)?\)?)(\s*\?)?$/);
    return m?m[1]+[m[2],m[4]].sort().join(' '+m[3]+' ')+(m[5]||''):t;
  }
  /* pick a question not yet seen */
  function makeFresh(topic,L,seen){
    var q,i=0;
    do{q=make(topic,L);i++;}while(seen&&seen[seenKey(q)]&&i<12);
    if(seen)seen[seenKey(q)]=1;
    return q;
  }
  /* compare a typed or tapped answer with the right one */
  function parseNum(s){
    s=String(s).trim().replace(/\u2212/g,'-').replace(/\s+/g,'');
    s=/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)?s.replace(/,/g,''):s.replace(/,/g,'.'); /* 1,000 is a thousand; 2,5 is 2.5 */
    var m=s.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
    if(m)return parseFloat(m[2])?parseFloat(m[1])/parseFloat(m[2]):NaN;
    if(/^-?\d*\.?\d+$/.test(s))return parseFloat(s);
    return NaN;
  }
  function same(user,right){
    var u=String(user).trim().replace(/\u2212/g,'-').replace(/\s+/g,'').toLowerCase(),r=String(right).replace(/\u2212/g,'-').replace(/\s+/g,'').toLowerCase();
    if(u===r)return true;
    /* if the right answer is a fraction in simplest form, an unsimplified one (4/8 for 1/2) is not accepted */
    var fu=u.match(/^(-?\d+)\/(-?\d+)$/),fr0=r.match(/^(-?\d+)\/(-?\d+)$/);
    function g2(x,y){x=Math.abs(x);y=Math.abs(y);while(y){var t=y;y=x%y;x=t;}return x;}
    if(fu&&fr0&&g2(+fr0[1],+fr0[2])===1&&g2(+fu[1],+fu[2])>1)return false;
    var a=parseNum(u),b=parseNum(r);
    return !isNaN(a)&&!isNaN(b)&&Math.abs(a-b)<1e-6;
  }
  return {TOPICS:TOPICS,BY:BY,TIPS:TIPS,make:make,makeFresh:makeFresh,same:same,ri:ri,pick:pick,shuffle:shuffle};
})();
window.MXML5=MXML5;
