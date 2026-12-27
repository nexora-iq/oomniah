import OperationalNotifications from '../communications/OperationalNotifications';

export default function AdminNotifications({revision}:{revision:string}){
 return <OperationalNotifications surface="admin" revision={revision}/>;
}
