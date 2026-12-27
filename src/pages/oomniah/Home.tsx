import {useParams} from 'react-router-dom';
import WhiteHome from './WhiteHome';

export function ThemeLandingRoute(){
 const {slug}=useParams();
 return <WhiteHome directTheme={slug}/>;
}
export function AllGifts(){
 return <WhiteHome allGifts/>;
}

export default function Home(){
 return <WhiteHome/>;
}
