import Recovery from '../admin-experience/people/Recovery';
import {Modal} from '../admin-experience/ui';

export default function AgentRecovery({user,onClose}:{user:string;onClose:()=>void}) {
  return <Modal title="استعادة كلمة المرور" onClose={onClose}><Recovery user={user}/></Modal>;
}
