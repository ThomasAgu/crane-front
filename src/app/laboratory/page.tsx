'use client';
import { Suspense } from 'react';
import NavBar from '@/components/layout/NavBar';
import FlowChart from '@/components/laboratory/FlowChart';
import TemplateSelector from '@/components/laboratory/TemplateSelector';
import { useLaboratory } from '@/hooks/useLaboratory';

function Laboratory() {
    const { 
        apps, 
        loading,
        error,
        popUp, 
        setPopUp, 
        selectedTemplate, 
        setSelectedTemplate, 
        selectedApp, 
        setSelectedApp,
        selectedAppMode,
        setSelectedAppMode,
    } = useLaboratory();

    return (
        <NavBar>
            <main className="relative flex md:min-h-screen">
                {popUp && (
                    <TemplateSelector 
                        setPopUp={setPopUp} 
                        setSelectedTemplate={setSelectedTemplate}
                        setSelectedApp={setSelectedApp}
                        setSelectedAppMode={setSelectedAppMode}
                        apps={apps}
                        loading={loading}
                        error={error}
                    />
                )}
                
                <FlowChart
                    selectedTemplate={selectedTemplate}
                    selectedApp={selectedApp}
                    selectedAppMode={selectedAppMode}
                />
            </main>
        </NavBar>
    );
}

export default function LaboratoryPage() {
    return (
        <Suspense>
            <Laboratory />
        </Suspense>
    );
}
