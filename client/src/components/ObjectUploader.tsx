// Referenced from blueprint:javascript_object_storage integration
import { useState, useRef } from "react";
import type { ReactNode } from "react";
import Uppy from "@uppy/core";
import { DashboardModal } from "@uppy/react";
// CSS imports disabled due to Vite compatibility issues - styles may need to be added manually if needed
// import "@uppy/core/dist/style.min.css";
// import "@uppy/dashboard/dist/style.min.css";
import AwsS3 from "@uppy/aws-s3";
import type { UploadResult } from "@uppy/core";
import { Button } from "@/components/ui/button";

interface UploadSuccessResult {
  success: true;
  url: string;
  file: {
    name: string;
    size: number;
  };
}

interface ObjectUploaderProps {
  maxNumberOfFiles?: number;
  maxFileSize?: number;
  allowedFileTypes?: string[];
  onComplete?: (result: UploadSuccessResult) => void;
  buttonClassName?: string;
  buttonVariant?: "default" | "destructive" | "outline" | "secondary" | "ghost";
  children: ReactNode;
  "data-testid"?: string;
}

export function ObjectUploader({
  maxNumberOfFiles = 1,
  maxFileSize = 10485760, // 10MB default
  allowedFileTypes,
  onComplete,
  buttonClassName,
  buttonVariant = "outline",
  children,
  "data-testid": dataTestId,
}: ObjectUploaderProps) {
  const [showModal, setShowModal] = useState(false);
  
  // Use ref to store object path so the Uppy complete handler gets the latest value
  const currentObjectPathRef = useRef<string>("");

  // Automatically fetch upload URL from backend
  const getUploadParameters = async () => {
    const response = await fetch('/api/objects/upload', {
      method: 'POST',
      credentials: 'include',
    });
    
    if (!response.ok) {
      throw new Error('Failed to get upload URL');
    }
    
    const data = await response.json();
    // Store object path in ref for later use in onComplete
    currentObjectPathRef.current = data.objectPath;
    
    return {
      method: 'PUT' as const,
      url: data.uploadURL,
      headers: {},
    };
  };

  const [uppy] = useState(() =>
    new Uppy({
      restrictions: {
        maxNumberOfFiles,
        maxFileSize,
        allowedFileTypes,
      },
      autoProceed: false,
    })
      .use(AwsS3, {
        shouldUseMultipart: false,
        getUploadParameters,
      })
      .on("complete", (result) => {
        if (result.successful && result.successful.length > 0) {
          const uploadedFile = result.successful[0];
          
          onComplete?.({
            success: true,
            url: currentObjectPathRef.current,
            file: {
              name: uploadedFile.name,
              size: uploadedFile.size || 0,
            },
          });
        }
        setShowModal(false);
      })
  );

  return (
    <div>
      <Button 
        onClick={() => setShowModal(true)} 
        className={buttonClassName} 
        variant={buttonVariant}
        data-testid={dataTestId}
      >
        {children}
      </Button>

      <DashboardModal
        uppy={uppy}
        open={showModal}
        onRequestClose={() => setShowModal(false)}
        proudlyDisplayPoweredByUppy={false}
      />
    </div>
  );
}
