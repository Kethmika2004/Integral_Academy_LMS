import {createFileRoute} from '@tanstack/react-router';
import {api} from '../../server/api.mjs';
export const Route=createFileRoute('/api/$')({server:{handlers:{GET:({request})=>api(request),POST:({request})=>api(request)}}});