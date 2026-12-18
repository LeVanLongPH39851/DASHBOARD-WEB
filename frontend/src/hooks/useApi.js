import { useCallback, useEffect, useRef, useState } from "react";

export const useApi = (apiFn, params = [], options = {}) => {
  const { enabled = true, shouldSkip = false } = options;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  // Theo dõi thứ tự request để chỉ cập nhật state theo request mới nhất
  const requestIdRef = useRef(0);

  // ✅ THÊM: refetch manual (backup cho trường hợp cần)
  const refetch = useCallback(
    (force = false) => {
      if (!enabled || (shouldSkip && !force)) return Promise.resolve(null);

      const currentRequestId = ++requestIdRef.current;
      setLoading(true);
      setError(null);
      // var isKill = false;

      // Append force to params when calling the API function
      const finalParams = [...params, force];

      return apiFn(...finalParams)
        .then((res) => {
          if (currentRequestId !== requestIdRef.current) {
            return undefined;
          }
          // if (!res?.data?.data?.[0]) { isKill = true; } else { isKill = false; }
          setData(res?.data);
          return res?.data;
        })
        .catch((err) => {
          if (currentRequestId !== requestIdRef.current) {
            return undefined;
          }
          setError(err);
          throw err;
        })
        .finally(() => {
          // if (!isKill)
          if (currentRequestId === requestIdRef.current) {
            setLoading(false);
          }
        });
    },
    [enabled, shouldSkip, apiFn, ...params],
  ); // eslint-disable-line react-hooks/exhaustive-deps

  // ✅ SỬA: auto call khi params thay đổi
  useEffect(() => {
    if (!enabled || shouldSkip) {
      setLoading(false);
      return;
    }
    refetch(); // dùng refetch thay vì duplicate logic
    return () => {
      requestIdRef.current += 1;
    };
  }, [refetch, enabled, shouldSkip]); // chỉ dep vào refetch → clean & safe

  // ✅ THÊM: lắng nghe event 'api-killed' để reset loading ngay khi kill request
  // useEffect(() => {
  //   const handleKilled = () => {
  //     setLoading(true);
  //     setError(null);
  //   };
  //   window.addEventListener('api-killed', handleKilled);
  //   return () => window.removeEventListener('api-killed', handleKilled);
  // }, []);

  return { data, loading, error, refetch };
};
