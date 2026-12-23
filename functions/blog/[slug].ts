import { type Assets, negotiate } from '../../server/markdown';

// The page, or its Markdown copy for a request that asks for one.
export const onRequest: PagesFunction<Assets> = ({ request, env }) => negotiate(request, env);
