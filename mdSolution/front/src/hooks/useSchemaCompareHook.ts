import { useCallback, useEffect, useState } from "react";
import {
    getSchemaList,
    getSchemaCount,
} from "../apis/schemaCompareApi";
import type {
    SchemaCompareListResponse,
    SchemaCountResponse,
} from "../types/schema";

export const initialSchemaCompareListResponse:
    SchemaCompareListResponse = {
    items: [],
    total: 0,
    page: 1,
    size: 10,
    total_pages: 0,
    criteria: "",
    keyword: "",
};

const useSchemaCompareHook = (
    page: number,
    size: number,
    criteria: string,
    keyword: string,
) => {
    const [data, setData] = useState<SchemaCompareListResponse>(
        initialSchemaCompareListResponse,
    );
    const [schemaCountInfo, setSchemaCountInfo] =
        useState<SchemaCountResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchList = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const result = await getSchemaList({
                page,
                size,
                criteria,
                keyword,
            });

            setData(result);
        } catch (err) {
            console.error("스키마 목록 조회 실패:", err);
            setError("스키마 목록을 불러오지 못했습니다.");
            setData(initialSchemaCompareListResponse);
        } finally {
            setLoading(false);
        }
    }, [page, size, criteria, keyword]);

    const fetchCount = useCallback(async () => {
        try {
            const result = await getSchemaCount();
            setSchemaCountInfo(result);
        } catch (err) {
            console.error("스키마 개수 조회 실패:", err);
        }
    }, []);

    const refresh = useCallback(async () => {
        await Promise.all([fetchList(), fetchCount()]);
    }, [fetchList, fetchCount]);

    useEffect(() => {
        void fetchList();
    }, [fetchList]);

    useEffect(() => {
        void fetchCount();
    }, [fetchCount]);

    return {
        data,
        schemaCountInfo,
        loading,
        error,
        refresh,
        fetchCount,
    };
};

export default useSchemaCompareHook;