import {createCustomerEditHandler} from '../../../server/gift-issuance/customerEdit.ts';

Deno.serve(createCustomerEditHandler(key=>Deno.env.get(key)));
