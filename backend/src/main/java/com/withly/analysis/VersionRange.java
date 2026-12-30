package com.withly.analysis;

import java.util.Arrays;
import java.util.regex.Pattern;

/** Numeric releases only. Never guess ordering for vendor suffixes or wildcard versions. */
final class VersionRange {
    private static final String RELEASE="[vV]?[0-9]{1,12}(?:[.][0-9]{1,12}){0,7}";
    private static final Pattern TERM=Pattern.compile("(>=|<=|>|<|=)?("+RELEASE+")");
    private static final Pattern INTERVAL=Pattern.compile("(\\[|\\()\\s*("+RELEASE+")\\s*,\\s*("+RELEASE+")\\s*(\\]|\\))");

    private VersionRange() {}

    private static long[] parts(String text) {
        String digits=text.replaceFirst("^[vV]","");
        return Arrays.stream(digits.split("[.]")).mapToLong(Long::parseLong).toArray();
    }

    private static int compare(long[] actual,String bound) {
        long[] expected=parts(bound);
        for(int i=0;i<Math.max(actual.length,expected.length);i++) {
            long left=i<actual.length?actual[i]:0;
            long right=i<expected.length?expected[i]:0;
            if (left!=right) return Long.compare(left,right);
        }
        return 0;
    }

    static boolean covers(String version,String constraint) {
        if (version==null || constraint==null || constraint.length()>100 ||
                !version.matches(RELEASE)) return false;
        long[] actual=parts(version);
        var range=constraint.strip();
        var interval=INTERVAL.matcher(range);
        if (interval.matches()) {
            int lo=compare(actual,interval.group(2));
            int hi=compare(actual,interval.group(3));
            return (lo>0 || lo==0 && interval.group(1).equals("[")) &&
                   (hi<0 || hi==0 && interval.group(4).equals("]"));
        }
        var terms=range.split("[ ]+");
        if (terms.length>2) return false;
        boolean lower=false,upper=false;
        for (String term:terms) {
            var matcher=TERM.matcher(term);
            if (!matcher.matches()) return false;
            int diff=compare(actual,matcher.group(2));
            String op=matcher.group(1);
            if (op==null || op.equals("=")) return terms.length==1 && diff==0;
            if (op.startsWith(">")) {
                if (lower || diff<0 || diff==0 && op.equals(">")) return false;
                lower=true;
            } else {
                if (upper || diff>0 || diff==0 && op.equals("<")) return false;
                upper=true;
            }
        }
        return true;
    }
}
