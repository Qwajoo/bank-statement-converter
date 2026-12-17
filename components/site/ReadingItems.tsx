import {renderCopy} from './Copy';

/** Keep related reading in pairs using the shared kit's responsive switcher. */
export function ReadingItems({items}: {items: readonly {title:string; body:string}[]}) {
 return <div className="ss-stack">{Array.from({length:Math.ceil(items.length/2)},(_,pair)=><div className="ss-switcher" key={pair}>{items.slice(pair*2,pair*2+2).map((item,index)=><article className="ss-stack" key={index}><h3>{item.title}</h3><p>{renderCopy(item.body)}</p></article>)}</div>)}</div>;
}
