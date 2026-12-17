'use strict';

// sRGB pairs from getComputedStyle, for opaque foreground and background.
function luminance(color){
  return color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{
    v/=255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  }).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
}
function contrast(a,b){
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
module.exports={contrast};
