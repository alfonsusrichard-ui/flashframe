'use client';
import {createContext,useContext} from 'react';
const Context=createContext(null);
export function BrandProvider({logo,children}){return <Context.Provider value={logo}>{children}</Context.Provider>}
export default function Brand(){const logo=useContext(Context);return logo?<img className="brand-uploaded" src={`/api/media/${logo}`} alt="Alfonstore"/>:<>ALFON<b>STORE</b></>}
