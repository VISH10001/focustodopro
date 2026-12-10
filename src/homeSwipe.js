// Native Android Home gestures never navigate to another page.
export function homeSwipeAction({dx,dy,threshold=72,leftOpen=false,rightOpen=false}){
 if(Math.abs(dx)<threshold||Math.abs(dx)<=Math.abs(dy)*1.5)return null;
 if(rightOpen)return dx>0?'close-right':null;
 if(leftOpen)return dx<0?'close-left':null;
 return dx<0?'open-right':'open-left';
}
