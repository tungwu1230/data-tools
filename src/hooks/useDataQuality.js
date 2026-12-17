import { useState, useEffect } from "react";

// Request by identity: the worker holds the complete source or merged dataset.
export function useDataQuality(request, active, target) {
  const [response, setResponse] = useState(null);
  const cached = response && response.target === target ? response.data : null;

  useEffect(() => {
    if (!active || !target || cached) return;
    let current = true;
    request("quality", { mergeId: target.mergeId, fileId: target.id }).then(
      (data) => {
        if (current) setResponse({ target, data });
      },
      (error) => {
        if (current) setResponse({ target, error });
      },
    );
    return () => {
      current = false;
    };
  }, [active, target, cached, request]);

  return {
    qualityData: cached,
    qualityError: response && response.target === target ? response.error : null,
    qualityPending: active && !!target && !cached,
  };
}
