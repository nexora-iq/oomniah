import {AuthoritySalesBoundary} from '../authority/session';
import SalesWorkspace from '../sales/SalesWorkspace';
export default function SalesAccess(){return <AuthoritySalesBoundary><SalesWorkspace/></AuthoritySalesBoundary>;}
