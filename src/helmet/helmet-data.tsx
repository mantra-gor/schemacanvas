import React from 'react';
import { Helmet } from 'react-helmet-async';
import { APP_DESCRIPTION, APP_NAME } from '@/lib/app-info';

export const HelmetData: React.FC = () => (
    <Helmet>
        <meta name="description" content={APP_DESCRIPTION} />
        <title>{APP_NAME}</title>
    </Helmet>
);
