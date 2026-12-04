/* Generated from MihonNooir b5edb30235bdf7bb431b03434e708ee856158dbb by scripts/build-hub-panel-engine.sh. MIT-licensed; see LICENSES/MihonNooir-MIT.txt. */
//region block: polyfills
if (typeof Math.imul === 'undefined') {
  Math.imul = function imul(a, b) {
    return (a & 4.29490176E9) * (b & 65535) + (a & 65535) * (b | 0) | 0;
  };
}
if (typeof ArrayBuffer.isView === 'undefined') {
  ArrayBuffer.isView = function (a) {
    return a != null && a.__proto__ != null && a.__proto__.__proto__ === Int8Array.prototype.__proto__;
  };
}
if (typeof Array.prototype.fill === 'undefined') {
  // Polyfill from https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/fill#Polyfill
  Object.defineProperty(Array.prototype, 'fill', {value: function (value) {
    // Steps 1-2.
    if (this == null) {
      throw new TypeError('this is null or not defined');
    }
    var O = Object(this); // Steps 3-5.
    var len = O.length >>> 0; // Steps 6-7.
    var start = arguments[1];
    var relativeStart = start >> 0; // Step 8.
    var k = relativeStart < 0 ? Math.max(len + relativeStart, 0) : Math.min(relativeStart, len); // Steps 9-10.
    var end = arguments[2];
    var relativeEnd = end === undefined ? len : end >> 0; // Step 11.
    var finalValue = relativeEnd < 0 ? Math.max(len + relativeEnd, 0) : Math.min(relativeEnd, len); // Step 12.
    while (k < finalValue) {
      O[k] = value;
      k++;
    }
    ; // Step 13.
    return O;
  }});
}
[Int8Array, Int16Array, Uint16Array, Int32Array, Float32Array, Float64Array].forEach(function (TypedArray) {
  if (typeof TypedArray.prototype.fill === 'undefined') {
    Object.defineProperty(TypedArray.prototype, 'fill', {value: Array.prototype.fill});
  }
});
if (typeof Math.clz32 === 'undefined') {
  Math.clz32 = function (log, LN2) {
    return function (x) {
      var asUint = x >>> 0;
      if (asUint === 0) {
        return 32;
      }
      return 31 - (log(asUint) / LN2 | 0) | 0; // the "| 0" acts like math.floor
    };
  }(Math.log, Math.LN2);
}
//endregion
//region block: imports
var imul_0 = Math.imul;
var isView = ArrayBuffer.isView;
var clz32 = Math.clz32;
//endregion
//region block: pre-declaration
initMetadataForInterface(CharSequence, 'CharSequence');
initMetadataForInterface(Comparable, 'Comparable');
initMetadataForClass(Number_0, 'Number');
initMetadataForClass(asSequence$$inlined$Sequence$1);
initMetadataForClass(Char, 'Char', VOID, VOID, [Comparable]);
initMetadataForInterface(Collection, 'Collection');
initMetadataForInterface(KtList, 'List', VOID, VOID, [Collection]);
initMetadataForInterface(KtSet, 'Set', VOID, VOID, [Collection]);
initMetadataForInterface(Entry, 'Entry');
initMetadataForInterface(KtMap, 'Map');
initMetadataForInterface(MutableIterable, 'MutableIterable');
initMetadataForCompanion(Companion);
initMetadataForClass(Enum, 'Enum', VOID, VOID, [Comparable]);
initMetadataForCompanion(Companion_0);
initMetadataForClass(Long, 'Long', VOID, Number_0, [Number_0, Comparable]);
initMetadataForInterface(FunctionAdapter, 'FunctionAdapter');
initMetadataForObject(Digit, 'Digit');
initMetadataForInterface(Comparator, 'Comparator');
initMetadataForObject(Unit, 'Unit');
initMetadataForClass(AbstractCollection, 'AbstractCollection', VOID, VOID, [Collection]);
initMetadataForClass(AbstractMutableCollection, 'AbstractMutableCollection', VOID, AbstractCollection, [AbstractCollection, Collection, MutableIterable]);
initMetadataForClass(IteratorImpl, 'IteratorImpl');
initMetadataForClass(ListIteratorImpl, 'ListIteratorImpl', VOID, IteratorImpl);
initMetadataForClass(AbstractMutableList, 'AbstractMutableList', VOID, AbstractMutableCollection, [AbstractMutableCollection, Collection, MutableIterable, KtList]);
initMetadataForInterface(RandomAccess, 'RandomAccess');
initMetadataForClass(SubList, 'SubList', VOID, AbstractMutableList, [AbstractMutableList, RandomAccess]);
initMetadataForClass(AbstractMap, 'AbstractMap', VOID, VOID, [KtMap]);
initMetadataForClass(AbstractMutableMap, 'AbstractMutableMap', VOID, AbstractMap, [AbstractMap, KtMap]);
initMetadataForClass(AbstractMutableSet, 'AbstractMutableSet', VOID, AbstractMutableCollection, [AbstractMutableCollection, Collection, MutableIterable, KtSet]);
initMetadataForCompanion(Companion_1);
initMetadataForClass(ArrayList, 'ArrayList', ArrayList_init_$Create$, AbstractMutableList, [AbstractMutableList, Collection, MutableIterable, KtList, RandomAccess]);
initMetadataForClass(HashMap, 'HashMap', HashMap_init_$Create$, AbstractMutableMap, [AbstractMutableMap, KtMap]);
initMetadataForClass(HashMapEntrySetBase, 'HashMapEntrySetBase', VOID, AbstractMutableSet, [Collection, MutableIterable, KtSet, AbstractMutableSet]);
initMetadataForClass(HashMapEntrySet, 'HashMapEntrySet', VOID, HashMapEntrySetBase);
initMetadataForClass(HashSet, 'HashSet', HashSet_init_$Create$, AbstractMutableSet, [AbstractMutableSet, Collection, MutableIterable, KtSet]);
initMetadataForCompanion(Companion_2);
initMetadataForClass(Itr, 'Itr');
initMetadataForClass(KeysItr, 'KeysItr', VOID, Itr);
initMetadataForClass(EntriesItr, 'EntriesItr', VOID, Itr);
initMetadataForClass(EntryRef, 'EntryRef', VOID, VOID, [Entry]);
function containsAllEntries(m) {
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp;
    if (isInterface(m, Collection)) {
      tmp = m.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s = m.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      // Inline function 'kotlin.js.unsafeCast' call
      // Inline function 'kotlin.js.asDynamic' call
      var entry = element;
      var tmp_0;
      if (!(entry == null) ? isInterface(entry, Entry) : false) {
        tmp_0 = this.containsOtherEntry_yvdc55_k$(entry);
      } else {
        tmp_0 = false;
      }
      if (!tmp_0) {
        tmp$ret$0 = false;
        break $l$block_0;
      }
    }
    tmp$ret$0 = true;
  }
  return tmp$ret$0;
}
initMetadataForInterface(InternalMap, 'InternalMap');
initMetadataForClass(InternalHashMap, 'InternalHashMap', InternalHashMap_init_$Create$, VOID, [InternalMap]);
initMetadataForClass(LinkedHashMap, 'LinkedHashMap', LinkedHashMap_init_$Create$, HashMap, [HashMap, KtMap]);
initMetadataForClass(LinkedHashSet, 'LinkedHashSet', LinkedHashSet_init_$Create$, HashSet, [HashSet, Collection, MutableIterable, KtSet]);
initMetadataForInterface(Continuation, 'Continuation');
initMetadataForClass(InterceptedCoroutine, 'InterceptedCoroutine', VOID, VOID, [Continuation]);
initMetadataForClass(CoroutineImpl, 'CoroutineImpl', VOID, InterceptedCoroutine, [InterceptedCoroutine, Continuation]);
initMetadataForObject(CompletedContinuation, 'CompletedContinuation', VOID, VOID, [Continuation]);
initMetadataForClass(createCoroutineUnintercepted$$inlined$createCoroutineFromSuspendFunction$1, VOID, VOID, CoroutineImpl);
initMetadataForClass(Exception, 'Exception', Exception_init_$Create$, Error);
initMetadataForClass(RuntimeException, 'RuntimeException', RuntimeException_init_$Create$, Exception);
initMetadataForClass(IllegalArgumentException, 'IllegalArgumentException', IllegalArgumentException_init_$Create$, RuntimeException);
initMetadataForClass(IllegalStateException, 'IllegalStateException', IllegalStateException_init_$Create$, RuntimeException);
initMetadataForClass(UnsupportedOperationException, 'UnsupportedOperationException', UnsupportedOperationException_init_$Create$, RuntimeException);
initMetadataForClass(NoSuchElementException, 'NoSuchElementException', NoSuchElementException_init_$Create$, RuntimeException);
initMetadataForClass(Error_0, 'Error', Error_init_$Create$, Error);
initMetadataForClass(IndexOutOfBoundsException, 'IndexOutOfBoundsException', IndexOutOfBoundsException_init_$Create$, RuntimeException);
initMetadataForClass(ConcurrentModificationException, 'ConcurrentModificationException', ConcurrentModificationException_init_$Create$, RuntimeException);
initMetadataForClass(ArithmeticException, 'ArithmeticException', ArithmeticException_init_$Create$, RuntimeException);
initMetadataForClass(NullPointerException, 'NullPointerException', NullPointerException_init_$Create$, RuntimeException);
initMetadataForClass(NoWhenBranchMatchedException, 'NoWhenBranchMatchedException', NoWhenBranchMatchedException_init_$Create$, RuntimeException);
initMetadataForClass(ClassCastException, 'ClassCastException', ClassCastException_init_$Create$, RuntimeException);
initMetadataForClass(StringBuilder, 'StringBuilder', StringBuilder_init_$Create$_0, VOID, [CharSequence]);
initMetadataForCompanion(Companion_3);
initMetadataForClass(Regex, 'Regex');
initMetadataForClass(MatchGroup, 'MatchGroup');
initMetadataForClass(findNext$1$groups$1, VOID, VOID, AbstractCollection, [Collection, AbstractCollection]);
initMetadataForClass(findNext$1);
initMetadataForClass(sam$kotlin_Comparator$0, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(AbstractIterator, 'AbstractIterator');
initMetadataForCompanion(Companion_4);
initMetadataForCompanion(Companion_5);
initMetadataForCompanion(Companion_6);
initMetadataForObject(EmptyList, 'EmptyList', VOID, VOID, [KtList, RandomAccess]);
initMetadataForObject(EmptyIterator, 'EmptyIterator');
initMetadataForClass(IntIterator, 'IntIterator');
initMetadataForClass(SequenceScope, 'SequenceScope', VOID, VOID, VOID, [1]);
initMetadataForClass(SequenceBuilderIterator, 'SequenceBuilderIterator', SequenceBuilderIterator, SequenceScope, [SequenceScope, Continuation], [1]);
initMetadataForClass(sequence$$inlined$Sequence$1);
initMetadataForClass(TransformingSequence$iterator$1);
initMetadataForClass(TransformingSequence, 'TransformingSequence');
initMetadataForClass(DistinctSequence, 'DistinctSequence');
initMetadataForClass(GeneratorSequence$iterator$1);
initMetadataForClass(GeneratorSequence, 'GeneratorSequence');
initMetadataForClass(DistinctIterator, 'DistinctIterator', VOID, AbstractIterator);
initMetadataForObject(EmptySet, 'EmptySet', VOID, VOID, [KtSet]);
initMetadataForObject(NaturalOrderComparator, 'NaturalOrderComparator', VOID, VOID, [Comparator]);
initMetadataForObject(Key, 'Key');
function releaseInterceptedContinuation(continuation) {
}
initMetadataForInterface(ContinuationInterceptor, 'ContinuationInterceptor');
initMetadataForObject(EmptyCoroutineContext, 'EmptyCoroutineContext');
initMetadataForClass(CoroutineSingletons, 'CoroutineSingletons', VOID, Enum);
initMetadataForCompanion(Companion_7);
initMetadataForClass(IntProgression, 'IntProgression');
initMetadataForClass(IntRange, 'IntRange', VOID, IntProgression);
initMetadataForClass(IntProgressionIterator, 'IntProgressionIterator', VOID, IntIterator);
initMetadataForCompanion(Companion_8);
initMetadataForCompanion(Companion_9);
initMetadataForClass(Failure, 'Failure');
initMetadataForClass(NotImplementedError, 'NotImplementedError', NotImplementedError, Error_0);
initMetadataForClass(Pair, 'Pair');
initMetadataForObject(NaturalPageOrder, 'NaturalPageOrder');
initMetadataForClass(PageRegion, 'PageRegion');
initMetadataForObject(PageSlicePlanner, 'PageSlicePlanner');
initMetadataForClass(PanelFitSlice, 'PanelFitSlice');
initMetadataForObject(PanelAutoFit, 'PanelAutoFit');
initMetadataForObject(PanelContextPeek, 'PanelContextPeek');
initMetadataForClass(PanelPlan, 'PanelPlan');
initMetadataForClass(PanelDebugEvent, 'PanelDebugEvent');
initMetadataForClass(sam$kotlin_Comparator$0_0, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_1, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_2, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_3, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_4, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap, 'Gap');
initMetadataForLambda(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda, CoroutineImpl, VOID, [1]);
initMetadataForClass(PanelDetectionCore$Detector$recoverDarkGutter$Band, 'Band');
initMetadataForClass(Detector, 'Detector');
initMetadataForClass(sam$kotlin_Comparator$0_5, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_6, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_7, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_8, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_9, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_10, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate, 'FrameCandidate');
initMetadataForClass(PanelDetectionCore$recoverPairedSlantedFramedRows$Rail, 'Rail');
initMetadataForClass(PanelDetectionCore$recoverSlantedHorizontalRails$Rail, 'Rail');
initMetadataForClass(PanelDetectionCore$recoverSlantedPaleGutter$Candidate, 'Candidate');
initMetadataForObject(PanelDetectionCore, 'PanelDetectionCore');
initMetadataForClass(Node, 'Node');
initMetadataForClass(Leaf, 'Leaf', VOID, Node);
initMetadataForClass(Split, 'Split', VOID, Node);
initMetadataForObject(PanelReadingOrder, 'PanelReadingOrder');
initMetadataForClass(Seam, 'Seam');
initMetadataForClass(sam$kotlin_Comparator$0_11, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForObject(PairedStructure, 'PairedStructure');
initMetadataForClass(Evidence, 'Evidence');
initMetadataForClass(Join, 'Join');
initMetadataForClass(Cut, 'Cut');
initMetadataForClass(sam$kotlin_Comparator$0_12, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForObject(PanelFragmentSecondLook, 'PanelFragmentSecondLook');
initMetadataForClass(sam$kotlin_Comparator$0_13, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_14, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_15, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForClass(sam$kotlin_Comparator$0_16, 'sam$kotlin_Comparator$0', VOID, VOID, [Comparator, FunctionAdapter]);
initMetadataForObject(PanelReadableSliceRefiner, 'PanelReadableSliceRefiner');
initMetadataForObject(PanelSafeSlicePlanner, 'PanelSafeSlicePlanner');
initMetadataForObject(PanelViewportPlanner, 'PanelViewportPlanner');
initMetadataForObject(PanelWhitespaceCrop, 'PanelWhitespaceCrop');
//endregion
function CharSequence() {
}
function Comparable() {
}
function Number_0() {
}
function maxOrNull(_this__u8e3s4) {
  // Inline function 'kotlin.collections.isEmpty' call
  if (_this__u8e3s4.length === 0)
    return null;
  var max = _this__u8e3s4[0];
  var inductionVariable = 1;
  var last = get_lastIndex_0(_this__u8e3s4);
  if (inductionVariable <= last)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var e = _this__u8e3s4[i];
      if (max < e)
        max = e;
    }
     while (!(i === last));
  return max;
}
function get_lastIndex(_this__u8e3s4) {
  return _this__u8e3s4.length - 1 | 0;
}
function contains(_this__u8e3s4, element) {
  return indexOf(_this__u8e3s4, element) >= 0;
}
function get_lastIndex_0(_this__u8e3s4) {
  return _this__u8e3s4.length - 1 | 0;
}
function indexOf(_this__u8e3s4, element) {
  var inductionVariable = 0;
  var last = _this__u8e3s4.length - 1 | 0;
  if (inductionVariable <= last)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      if (element === _this__u8e3s4[index]) {
        return index;
      }
    }
     while (inductionVariable <= last);
  return -1;
}
function toCollection(_this__u8e3s4, destination) {
  var inductionVariable = 0;
  var last = _this__u8e3s4.length;
  while (inductionVariable < last) {
    var item = _this__u8e3s4[inductionVariable];
    inductionVariable = inductionVariable + 1 | 0;
    destination.add_utx5q5_k$(item);
  }
  return destination;
}
function indexOf_0(_this__u8e3s4, element) {
  if (element == null) {
    var inductionVariable = 0;
    var last = _this__u8e3s4.length - 1 | 0;
    if (inductionVariable <= last)
      do {
        var index = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        if (_this__u8e3s4[index] == null) {
          return index;
        }
      }
       while (inductionVariable <= last);
  } else {
    var inductionVariable_0 = 0;
    var last_0 = _this__u8e3s4.length - 1 | 0;
    if (inductionVariable_0 <= last_0)
      do {
        var index_0 = inductionVariable_0;
        inductionVariable_0 = inductionVariable_0 + 1 | 0;
        if (equals(element, _this__u8e3s4[index_0])) {
          return index_0;
        }
      }
       while (inductionVariable_0 <= last_0);
  }
  return -1;
}
function get_lastIndex_1(_this__u8e3s4) {
  return _this__u8e3s4.length - 1 | 0;
}
function joinToString(_this__u8e3s4, separator, prefix, postfix, limit, truncated, transform) {
  separator = separator === VOID ? ', ' : separator;
  prefix = prefix === VOID ? '' : prefix;
  postfix = postfix === VOID ? '' : postfix;
  limit = limit === VOID ? -1 : limit;
  truncated = truncated === VOID ? '...' : truncated;
  transform = transform === VOID ? null : transform;
  return joinTo(_this__u8e3s4, StringBuilder_init_$Create$_0(), separator, prefix, postfix, limit, truncated, transform).toString();
}
function joinTo(_this__u8e3s4, buffer, separator, prefix, postfix, limit, truncated, transform) {
  separator = separator === VOID ? ', ' : separator;
  prefix = prefix === VOID ? '' : prefix;
  postfix = postfix === VOID ? '' : postfix;
  limit = limit === VOID ? -1 : limit;
  truncated = truncated === VOID ? '...' : truncated;
  transform = transform === VOID ? null : transform;
  buffer.append_jgojdo_k$(prefix);
  var count = 0;
  var inductionVariable = 0;
  var last = _this__u8e3s4.length;
  $l$loop: while (inductionVariable < last) {
    var element = _this__u8e3s4[inductionVariable];
    inductionVariable = inductionVariable + 1 | 0;
    count = count + 1 | 0;
    if (count > 1) {
      buffer.append_jgojdo_k$(separator);
    }
    if (limit < 0 || count <= limit) {
      appendElement(buffer, element, transform);
    } else
      break $l$loop;
  }
  if (limit >= 0 && count > limit) {
    buffer.append_jgojdo_k$(truncated);
  }
  buffer.append_jgojdo_k$(postfix);
  return buffer;
}
function joinToString_0(_this__u8e3s4, separator, prefix, postfix, limit, truncated, transform) {
  separator = separator === VOID ? ', ' : separator;
  prefix = prefix === VOID ? '' : prefix;
  postfix = postfix === VOID ? '' : postfix;
  limit = limit === VOID ? -1 : limit;
  truncated = truncated === VOID ? '...' : truncated;
  transform = transform === VOID ? null : transform;
  return joinTo_0(_this__u8e3s4, StringBuilder_init_$Create$_0(), separator, prefix, postfix, limit, truncated, transform).toString();
}
function joinTo_0(_this__u8e3s4, buffer, separator, prefix, postfix, limit, truncated, transform) {
  separator = separator === VOID ? ', ' : separator;
  prefix = prefix === VOID ? '' : prefix;
  postfix = postfix === VOID ? '' : postfix;
  limit = limit === VOID ? -1 : limit;
  truncated = truncated === VOID ? '...' : truncated;
  transform = transform === VOID ? null : transform;
  buffer.append_jgojdo_k$(prefix);
  var count = 0;
  var _iterator__ex2g4s = _this__u8e3s4.iterator_jk1svi_k$();
  $l$loop: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    count = count + 1 | 0;
    if (count > 1) {
      buffer.append_jgojdo_k$(separator);
    }
    if (limit < 0 || count <= limit) {
      appendElement(buffer, element, transform);
    } else
      break $l$loop;
  }
  if (limit >= 0 && count > limit) {
    buffer.append_jgojdo_k$(truncated);
  }
  buffer.append_jgojdo_k$(postfix);
  return buffer;
}
function toMutableList(_this__u8e3s4) {
  return ArrayList_init_$Create$_1(_this__u8e3s4);
}
function first(_this__u8e3s4) {
  if (_this__u8e3s4.isEmpty_y1axqb_k$())
    throw NoSuchElementException_init_$Create$_0('List is empty.');
  return _this__u8e3s4.get_c1px32_k$(0);
}
function last(_this__u8e3s4) {
  if (_this__u8e3s4.isEmpty_y1axqb_k$())
    throw NoSuchElementException_init_$Create$_0('List is empty.');
  return _this__u8e3s4.get_c1px32_k$(get_lastIndex_2(_this__u8e3s4));
}
function zipWithNext(_this__u8e3s4) {
  var tmp$ret$0;
  $l$block: {
    // Inline function 'kotlin.collections.zipWithNext' call
    var iterator = _this__u8e3s4.iterator_jk1svi_k$();
    if (!iterator.hasNext_bitz1p_k$()) {
      tmp$ret$0 = emptyList();
      break $l$block;
    }
    // Inline function 'kotlin.collections.mutableListOf' call
    var result = ArrayList_init_$Create$();
    var current = iterator.next_20eer_k$();
    while (iterator.hasNext_bitz1p_k$()) {
      var next = iterator.next_20eer_k$();
      var a = current;
      var tmp$ret$2 = to(a, next);
      result.add_utx5q5_k$(tmp$ret$2);
      current = next;
    }
    tmp$ret$0 = result;
  }
  return tmp$ret$0;
}
function sorted(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, Collection)) {
    if (_this__u8e3s4.get_size_woubt6_k$() <= 1)
      return toList(_this__u8e3s4);
    // Inline function 'kotlin.collections.toTypedArray' call
    var tmp = copyToArray(_this__u8e3s4);
    // Inline function 'kotlin.apply' call
    var this_0 = isArray(tmp) ? tmp : THROW_CCE();
    sort(this_0);
    return asList(this_0);
  }
  // Inline function 'kotlin.apply' call
  var this_1 = toMutableList_0(_this__u8e3s4);
  sort_0(this_1);
  return this_1;
}
function sortedWith(_this__u8e3s4, comparator) {
  if (isInterface(_this__u8e3s4, Collection)) {
    if (_this__u8e3s4.get_size_woubt6_k$() <= 1)
      return toList(_this__u8e3s4);
    // Inline function 'kotlin.collections.toTypedArray' call
    var tmp = copyToArray(_this__u8e3s4);
    // Inline function 'kotlin.apply' call
    var this_0 = isArray(tmp) ? tmp : THROW_CCE();
    sortWith(this_0, comparator);
    return asList(this_0);
  }
  // Inline function 'kotlin.apply' call
  var this_1 = toMutableList_0(_this__u8e3s4);
  sortWith_0(this_1, comparator);
  return this_1;
}
function single(_this__u8e3s4) {
  var tmp;
  switch (_this__u8e3s4.get_size_woubt6_k$()) {
    case 0:
      throw NoSuchElementException_init_$Create$_0('List is empty.');
    case 1:
      tmp = _this__u8e3s4.get_c1px32_k$(0);
      break;
    default:
      throw IllegalArgumentException_init_$Create$_0('List has more than one element.');
  }
  return tmp;
}
function minWithOrNull(_this__u8e3s4, comparator) {
  var iterator = _this__u8e3s4.iterator_jk1svi_k$();
  if (!iterator.hasNext_bitz1p_k$())
    return null;
  var min = iterator.next_20eer_k$();
  while (iterator.hasNext_bitz1p_k$()) {
    var e = iterator.next_20eer_k$();
    if (comparator.compare(min, e) > 0)
      min = e;
  }
  return min;
}
function take(_this__u8e3s4, n) {
  // Inline function 'kotlin.require' call
  if (!(n >= 0)) {
    var message = 'Requested element count ' + n + ' is less than zero.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  if (n === 0)
    return emptyList();
  if (isInterface(_this__u8e3s4, Collection)) {
    if (n >= _this__u8e3s4.get_size_woubt6_k$())
      return toList(_this__u8e3s4);
    if (n === 1)
      return listOf(first_0(_this__u8e3s4));
  }
  var count = 0;
  var list = ArrayList_init_$Create$_0(n);
  var _iterator__ex2g4s = _this__u8e3s4.iterator_jk1svi_k$();
  $l$loop: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    list.add_utx5q5_k$(item);
    count = count + 1 | 0;
    if (count === n)
      break $l$loop;
  }
  return optimizeReadOnlyList(list);
}
function reversed(_this__u8e3s4) {
  var tmp;
  if (isInterface(_this__u8e3s4, Collection)) {
    tmp = _this__u8e3s4.get_size_woubt6_k$() <= 1;
  } else {
    tmp = false;
  }
  if (tmp)
    return toList(_this__u8e3s4);
  var list = toMutableList_0(_this__u8e3s4);
  reverse(list);
  return list;
}
function plus(_this__u8e3s4, elements) {
  if (isInterface(elements, Collection)) {
    var result = ArrayList_init_$Create$_0(_this__u8e3s4.get_size_woubt6_k$() + elements.get_size_woubt6_k$() | 0);
    result.addAll_h3ej1q_k$(_this__u8e3s4);
    result.addAll_h3ej1q_k$(elements);
    return result;
  } else {
    var result_0 = ArrayList_init_$Create$_1(_this__u8e3s4);
    addAll(result_0, elements);
    return result_0;
  }
}
function drop(_this__u8e3s4, n) {
  // Inline function 'kotlin.require' call
  if (!(n >= 0)) {
    var message = 'Requested element count ' + n + ' is less than zero.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  if (n === 0)
    return toList(_this__u8e3s4);
  var list;
  if (isInterface(_this__u8e3s4, Collection)) {
    var resultSize = _this__u8e3s4.get_size_woubt6_k$() - n | 0;
    if (resultSize <= 0)
      return emptyList();
    if (resultSize === 1)
      return listOf(last_0(_this__u8e3s4));
    list = ArrayList_init_$Create$_0(resultSize);
    if (isInterface(_this__u8e3s4, KtList)) {
      if (isInterface(_this__u8e3s4, RandomAccess)) {
        var inductionVariable = n;
        var last = _this__u8e3s4.get_size_woubt6_k$();
        if (inductionVariable < last)
          do {
            var index = inductionVariable;
            inductionVariable = inductionVariable + 1 | 0;
            list.add_utx5q5_k$(_this__u8e3s4.get_c1px32_k$(index));
          }
           while (inductionVariable < last);
      } else {
        // Inline function 'kotlin.collections.iterator' call
        var _iterator__ex2g4s = _this__u8e3s4.listIterator_70e65o_k$(n);
        while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
          var item = _iterator__ex2g4s.next_20eer_k$();
          list.add_utx5q5_k$(item);
        }
      }
      return list;
    }
  } else {
    list = ArrayList_init_$Create$();
  }
  var count = 0;
  var _iterator__ex2g4s_0 = _this__u8e3s4.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var item_0 = _iterator__ex2g4s_0.next_20eer_k$();
    if (count >= n)
      list.add_utx5q5_k$(item_0);
    else {
      count = count + 1 | 0;
    }
  }
  return optimizeReadOnlyList(list);
}
function toList(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, Collection)) {
    var tmp;
    switch (_this__u8e3s4.get_size_woubt6_k$()) {
      case 0:
        tmp = emptyList();
        break;
      case 1:
        var tmp_0;
        if (isInterface(_this__u8e3s4, KtList)) {
          tmp_0 = _this__u8e3s4.get_c1px32_k$(0);
        } else {
          tmp_0 = _this__u8e3s4.iterator_jk1svi_k$().next_20eer_k$();
        }

        tmp = listOf(tmp_0);
        break;
      default:
        tmp = toMutableList(_this__u8e3s4);
        break;
    }
    return tmp;
  }
  return optimizeReadOnlyList(toMutableList_0(_this__u8e3s4));
}
function distinct(_this__u8e3s4) {
  return toList(toMutableSet(_this__u8e3s4));
}
function toSet(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, Collection)) {
    var tmp;
    switch (_this__u8e3s4.get_size_woubt6_k$()) {
      case 0:
        tmp = emptySet();
        break;
      case 1:
        var tmp_0;
        if (isInterface(_this__u8e3s4, KtList)) {
          tmp_0 = _this__u8e3s4.get_c1px32_k$(0);
        } else {
          tmp_0 = _this__u8e3s4.iterator_jk1svi_k$().next_20eer_k$();
        }

        tmp = setOf(tmp_0);
        break;
      default:
        tmp = toCollection_0(_this__u8e3s4, LinkedHashSet_init_$Create$_1(mapCapacity(_this__u8e3s4.get_size_woubt6_k$())));
        break;
    }
    return tmp;
  }
  return optimizeReadOnlySet(toCollection_0(_this__u8e3s4, LinkedHashSet_init_$Create$()));
}
function asSequence(_this__u8e3s4) {
  // Inline function 'kotlin.sequences.Sequence' call
  return new asSequence$$inlined$Sequence$1(_this__u8e3s4);
}
function toMutableList_0(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, Collection))
    return toMutableList(_this__u8e3s4);
  return toCollection_0(_this__u8e3s4, ArrayList_init_$Create$());
}
function first_0(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, KtList))
    return first(_this__u8e3s4);
  else {
    var iterator = _this__u8e3s4.iterator_jk1svi_k$();
    if (!iterator.hasNext_bitz1p_k$())
      throw NoSuchElementException_init_$Create$_0('Collection is empty.');
    return iterator.next_20eer_k$();
  }
}
function last_0(_this__u8e3s4) {
  if (isInterface(_this__u8e3s4, KtList))
    return last(_this__u8e3s4);
  else {
    var iterator = _this__u8e3s4.iterator_jk1svi_k$();
    if (!iterator.hasNext_bitz1p_k$())
      throw NoSuchElementException_init_$Create$_0('Collection is empty.');
    var last_0 = iterator.next_20eer_k$();
    while (iterator.hasNext_bitz1p_k$())
      last_0 = iterator.next_20eer_k$();
    return last_0;
  }
}
function toMutableSet(_this__u8e3s4) {
  var tmp;
  if (isInterface(_this__u8e3s4, Collection)) {
    tmp = LinkedHashSet_init_$Create$_0(_this__u8e3s4);
  } else {
    tmp = toCollection_0(_this__u8e3s4, LinkedHashSet_init_$Create$());
  }
  return tmp;
}
function toCollection_0(_this__u8e3s4, destination) {
  var _iterator__ex2g4s = _this__u8e3s4.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    destination.add_utx5q5_k$(item);
  }
  return destination;
}
function asSequence$$inlined$Sequence$1($this_asSequence) {
  this.$this_asSequence_1 = $this_asSequence;
}
protoOf(asSequence$$inlined$Sequence$1).iterator_jk1svi_k$ = function () {
  return this.$this_asSequence_1.iterator_jk1svi_k$();
};
function until(_this__u8e3s4, to) {
  if (to <= -2147483648)
    return Companion_getInstance_7().EMPTY_1;
  return numberRangeToNumber(_this__u8e3s4, to - 1 | 0);
}
function coerceIn(_this__u8e3s4, minimumValue, maximumValue) {
  if (compare(minimumValue, maximumValue) > 0)
    throw IllegalArgumentException_init_$Create$_0('Cannot coerce value to an empty range: maximum ' + maximumValue.toString() + ' is less than minimum ' + minimumValue.toString() + '.');
  if (compare(_this__u8e3s4, minimumValue) < 0)
    return minimumValue;
  if (compare(_this__u8e3s4, maximumValue) > 0)
    return maximumValue;
  return _this__u8e3s4;
}
function coerceIn_0(_this__u8e3s4, minimumValue, maximumValue) {
  if (minimumValue > maximumValue)
    throw IllegalArgumentException_init_$Create$_0('Cannot coerce value to an empty range: maximum ' + maximumValue + ' is less than minimum ' + minimumValue + '.');
  if (_this__u8e3s4 < minimumValue)
    return minimumValue;
  if (_this__u8e3s4 > maximumValue)
    return maximumValue;
  return _this__u8e3s4;
}
function coerceAtMost(_this__u8e3s4, maximumValue) {
  return compare(_this__u8e3s4, maximumValue) > 0 ? maximumValue : _this__u8e3s4;
}
function coerceAtLeast(_this__u8e3s4, minimumValue) {
  return _this__u8e3s4 < minimumValue ? minimumValue : _this__u8e3s4;
}
function coerceAtMost_0(_this__u8e3s4, maximumValue) {
  return _this__u8e3s4 > maximumValue ? maximumValue : _this__u8e3s4;
}
function step(_this__u8e3s4, step) {
  checkStepIsPositive(step > 0, step);
  return Companion_instance_8.fromClosedRange_y6bqsv_k$(_this__u8e3s4.first_1, _this__u8e3s4.last_1, _this__u8e3s4.step_1 > 0 ? step : -step | 0);
}
function toList_0(_this__u8e3s4) {
  var it = _this__u8e3s4.iterator_jk1svi_k$();
  if (!it.hasNext_bitz1p_k$())
    return emptyList();
  var element = it.next_20eer_k$();
  if (!it.hasNext_bitz1p_k$())
    return listOf(element);
  var dst = ArrayList_init_$Create$();
  dst.add_utx5q5_k$(element);
  while (it.hasNext_bitz1p_k$()) {
    dst.add_utx5q5_k$(it.next_20eer_k$());
  }
  return dst;
}
function map(_this__u8e3s4, transform) {
  return new TransformingSequence(_this__u8e3s4, transform);
}
function distinct_0(_this__u8e3s4) {
  return distinctBy(_this__u8e3s4, distinct$lambda);
}
function distinctBy(_this__u8e3s4, selector) {
  return new DistinctSequence(_this__u8e3s4, selector);
}
function distinct$lambda(it) {
  return it;
}
function _Char___init__impl__6a9atx(value) {
  return value;
}
function _get_value__a43j40($this) {
  return $this;
}
function Char__compareTo_impl_ypi4mb($this, other) {
  return _get_value__a43j40($this) - _get_value__a43j40(other) | 0;
}
function Char__toInt_impl_vasixd($this) {
  return _get_value__a43j40($this);
}
function toString($this) {
  // Inline function 'kotlin.js.unsafeCast' call
  return String.fromCharCode(_get_value__a43j40($this));
}
function Char() {
}
function KtList() {
}
function Collection() {
}
function KtSet() {
}
function Entry() {
}
function KtMap() {
}
function MutableIterable() {
}
function Companion() {
}
var Companion_instance;
function Companion_getInstance() {
  return Companion_instance;
}
function Enum(name, ordinal) {
  this.name_1 = name;
  this.ordinal_1 = ordinal;
}
protoOf(Enum).compareTo_30rs7w_k$ = function (other) {
  return compareTo(this.ordinal_1, other.ordinal_1);
};
protoOf(Enum).compareTo_hpufkf_k$ = function (other) {
  return this.compareTo_30rs7w_k$(other instanceof Enum ? other : THROW_CCE());
};
protoOf(Enum).equals = function (other) {
  return this === other;
};
protoOf(Enum).hashCode = function () {
  return identityHashCode(this);
};
protoOf(Enum).toString = function () {
  return this.name_1;
};
function toString_0(_this__u8e3s4) {
  var tmp1_elvis_lhs = _this__u8e3s4 == null ? null : toString_1(_this__u8e3s4);
  return tmp1_elvis_lhs == null ? 'null' : tmp1_elvis_lhs;
}
function Companion_0() {
  Companion_instance_0 = this;
  this.MIN_VALUE_1 = new Long(0, -2147483648);
  this.MAX_VALUE_1 = new Long(-1, 2147483647);
  this.SIZE_BYTES_1 = 8;
  this.SIZE_BITS_1 = 64;
}
var Companion_instance_0;
function Companion_getInstance_0() {
  if (Companion_instance_0 == null)
    new Companion_0();
  return Companion_instance_0;
}
function Long(low, high) {
  Companion_getInstance_0();
  Number_0.call(this);
  this.low_1 = low;
  this.high_1 = high;
}
protoOf(Long).compareTo_222nlo_k$ = function (other) {
  return compare(this, other);
};
protoOf(Long).compareTo_hpufkf_k$ = function (other) {
  return this.compareTo_222nlo_k$(other instanceof Long ? other : THROW_CCE());
};
protoOf(Long).toString = function () {
  return toStringImpl(this, 10);
};
protoOf(Long).equals = function (other) {
  var tmp;
  if (other instanceof Long) {
    tmp = equalsLong(this, other);
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(Long).hashCode = function () {
  return hashCode(this);
};
protoOf(Long).valueOf = function () {
  return toNumber(this);
};
function abs(_this__u8e3s4) {
  var tmp;
  // Inline function 'kotlin.js.internal.isNegative' call
  if (_this__u8e3s4 < 0) {
    // Inline function 'kotlin.js.internal.unaryMinus' call
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    tmp = -_this__u8e3s4;
  } else {
    tmp = _this__u8e3s4;
  }
  return tmp;
}
function implement(interfaces) {
  var maxSize = 1;
  var masks = [];
  var inductionVariable = 0;
  var last = interfaces.length;
  while (inductionVariable < last) {
    var i = interfaces[inductionVariable];
    inductionVariable = inductionVariable + 1 | 0;
    var currentSize = maxSize;
    var tmp0_elvis_lhs = i.prototype.$imask$;
    var imask = tmp0_elvis_lhs == null ? i.$imask$ : tmp0_elvis_lhs;
    if (!(imask == null)) {
      masks.push(imask);
      currentSize = imask.length;
    }
    var iid = i.$metadata$.iid;
    var tmp;
    if (iid == null) {
      tmp = null;
    } else {
      // Inline function 'kotlin.let' call
      tmp = bitMaskWith(iid);
    }
    var iidImask = tmp;
    if (!(iidImask == null)) {
      masks.push(iidImask);
      currentSize = Math.max(currentSize, iidImask.length);
    }
    if (currentSize > maxSize) {
      maxSize = currentSize;
    }
  }
  return compositeBitMask(maxSize, masks);
}
function bitMaskWith(activeBit) {
  var numberIndex = activeBit >> 5;
  var intArray = new Int32Array(numberIndex + 1 | 0);
  var positionInNumber = activeBit & 31;
  var numberWithSettledBit = 1 << positionInNumber;
  intArray[numberIndex] = intArray[numberIndex] | numberWithSettledBit;
  return intArray;
}
function compositeBitMask(capacity, masks) {
  var tmp = 0;
  var tmp_0 = new Int32Array(capacity);
  while (tmp < capacity) {
    var tmp_1 = tmp;
    var result = 0;
    var inductionVariable = 0;
    var last = masks.length;
    while (inductionVariable < last) {
      var mask = masks[inductionVariable];
      inductionVariable = inductionVariable + 1 | 0;
      if (tmp_1 < mask.length) {
        result = result | mask[tmp_1];
      }
    }
    tmp_0[tmp_1] = result;
    tmp = tmp + 1 | 0;
  }
  return tmp_0;
}
function isBitSet(_this__u8e3s4, possibleActiveBit) {
  var numberIndex = possibleActiveBit >> 5;
  if (numberIndex > _this__u8e3s4.length)
    return false;
  var positionInNumber = possibleActiveBit & 31;
  var numberWithSettledBit = 1 << positionInNumber;
  return !((_this__u8e3s4[numberIndex] & numberWithSettledBit) === 0);
}
function FunctionAdapter() {
}
function booleanArray(size) {
  var tmp0 = 'BooleanArray';
  // Inline function 'withType' call
  var array = fillArrayVal(Array(size), false);
  array.$type$ = tmp0;
  // Inline function 'kotlin.js.unsafeCast' call
  return array;
}
function fillArrayVal(array, initValue) {
  var inductionVariable = 0;
  var last = array.length - 1 | 0;
  if (inductionVariable <= last)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      array[i] = initValue;
    }
     while (!(i === last));
  return array;
}
function longArray(size) {
  var tmp0 = 'LongArray';
  // Inline function 'withType' call
  var array = fillArrayVal(Array(size), new Long(0, 0));
  array.$type$ = tmp0;
  // Inline function 'kotlin.js.unsafeCast' call
  return array;
}
function charArrayOf(arr) {
  var tmp0 = 'CharArray';
  // Inline function 'withType' call
  var array = new Uint16Array(arr);
  array.$type$ = tmp0;
  // Inline function 'kotlin.js.unsafeCast' call
  return array;
}
function get_buf() {
  _init_properties_bitUtils_kt__nfcg4k();
  return buf;
}
var buf;
function get_bufFloat64() {
  _init_properties_bitUtils_kt__nfcg4k();
  return bufFloat64;
}
var bufFloat64;
var bufFloat32;
function get_bufInt32() {
  _init_properties_bitUtils_kt__nfcg4k();
  return bufInt32;
}
var bufInt32;
function get_lowIndex() {
  _init_properties_bitUtils_kt__nfcg4k();
  return lowIndex;
}
var lowIndex;
function get_highIndex() {
  _init_properties_bitUtils_kt__nfcg4k();
  return highIndex;
}
var highIndex;
function getNumberHashCode(obj) {
  _init_properties_bitUtils_kt__nfcg4k();
  // Inline function 'kotlin.js.jsBitwiseOr' call
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  if ((obj | 0) === obj) {
    return numberToInt(obj);
  }
  get_bufFloat64()[0] = obj;
  return imul_0(get_bufInt32()[get_highIndex()], 31) + get_bufInt32()[get_lowIndex()] | 0;
}
var properties_initialized_bitUtils_kt_i2bo3e;
function _init_properties_bitUtils_kt__nfcg4k() {
  if (!properties_initialized_bitUtils_kt_i2bo3e) {
    properties_initialized_bitUtils_kt_i2bo3e = true;
    buf = new ArrayBuffer(8);
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    bufFloat64 = new Float64Array(get_buf());
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    bufFloat32 = new Float32Array(get_buf());
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    bufInt32 = new Int32Array(get_buf());
    // Inline function 'kotlin.run' call
    get_bufFloat64()[0] = -1.0;
    lowIndex = !(get_bufInt32()[0] === 0) ? 1 : 0;
    highIndex = 1 - get_lowIndex() | 0;
  }
}
function get_ZERO() {
  _init_properties_boxedLong_kt__v24qrw();
  return ZERO;
}
var ZERO;
function get_ONE() {
  _init_properties_boxedLong_kt__v24qrw();
  return ONE;
}
var ONE;
function get_NEG_ONE() {
  _init_properties_boxedLong_kt__v24qrw();
  return NEG_ONE;
}
var NEG_ONE;
function get_MAX_VALUE() {
  _init_properties_boxedLong_kt__v24qrw();
  return MAX_VALUE;
}
var MAX_VALUE;
function get_MIN_VALUE() {
  _init_properties_boxedLong_kt__v24qrw();
  return MIN_VALUE;
}
var MIN_VALUE;
function get_TWO_PWR_24_() {
  _init_properties_boxedLong_kt__v24qrw();
  return TWO_PWR_24_;
}
var TWO_PWR_24_;
function compare(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  if (equalsLong(_this__u8e3s4, other)) {
    return 0;
  }
  var thisNeg = isNegative(_this__u8e3s4);
  var otherNeg = isNegative(other);
  return thisNeg && !otherNeg ? -1 : !thisNeg && otherNeg ? 1 : isNegative(subtract(_this__u8e3s4, other)) ? -1 : 1;
}
function add(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  var a48 = _this__u8e3s4.high_1 >>> 16 | 0;
  var a32 = _this__u8e3s4.high_1 & 65535;
  var a16 = _this__u8e3s4.low_1 >>> 16 | 0;
  var a00 = _this__u8e3s4.low_1 & 65535;
  var b48 = other.high_1 >>> 16 | 0;
  var b32 = other.high_1 & 65535;
  var b16 = other.low_1 >>> 16 | 0;
  var b00 = other.low_1 & 65535;
  var c48 = 0;
  var c32 = 0;
  var c16 = 0;
  var c00 = 0;
  c00 = c00 + (a00 + b00 | 0) | 0;
  c16 = c16 + (c00 >>> 16 | 0) | 0;
  c00 = c00 & 65535;
  c16 = c16 + (a16 + b16 | 0) | 0;
  c32 = c32 + (c16 >>> 16 | 0) | 0;
  c16 = c16 & 65535;
  c32 = c32 + (a32 + b32 | 0) | 0;
  c48 = c48 + (c32 >>> 16 | 0) | 0;
  c32 = c32 & 65535;
  c48 = c48 + (a48 + b48 | 0) | 0;
  c48 = c48 & 65535;
  return new Long(c16 << 16 | c00, c48 << 16 | c32);
}
function subtract(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  return add(_this__u8e3s4, negate(other));
}
function multiply(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  if (isZero(_this__u8e3s4)) {
    return get_ZERO();
  } else if (isZero(other)) {
    return get_ZERO();
  }
  if (equalsLong(_this__u8e3s4, get_MIN_VALUE())) {
    return isOdd(other) ? get_MIN_VALUE() : get_ZERO();
  } else if (equalsLong(other, get_MIN_VALUE())) {
    return isOdd(_this__u8e3s4) ? get_MIN_VALUE() : get_ZERO();
  }
  if (isNegative(_this__u8e3s4)) {
    var tmp;
    if (isNegative(other)) {
      tmp = multiply(negate(_this__u8e3s4), negate(other));
    } else {
      tmp = negate(multiply(negate(_this__u8e3s4), other));
    }
    return tmp;
  } else if (isNegative(other)) {
    return negate(multiply(_this__u8e3s4, negate(other)));
  }
  if (lessThan(_this__u8e3s4, get_TWO_PWR_24_()) && lessThan(other, get_TWO_PWR_24_())) {
    return fromNumber(toNumber(_this__u8e3s4) * toNumber(other));
  }
  var a48 = _this__u8e3s4.high_1 >>> 16 | 0;
  var a32 = _this__u8e3s4.high_1 & 65535;
  var a16 = _this__u8e3s4.low_1 >>> 16 | 0;
  var a00 = _this__u8e3s4.low_1 & 65535;
  var b48 = other.high_1 >>> 16 | 0;
  var b32 = other.high_1 & 65535;
  var b16 = other.low_1 >>> 16 | 0;
  var b00 = other.low_1 & 65535;
  var c48 = 0;
  var c32 = 0;
  var c16 = 0;
  var c00 = 0;
  c00 = c00 + imul_0(a00, b00) | 0;
  c16 = c16 + (c00 >>> 16 | 0) | 0;
  c00 = c00 & 65535;
  c16 = c16 + imul_0(a16, b00) | 0;
  c32 = c32 + (c16 >>> 16 | 0) | 0;
  c16 = c16 & 65535;
  c16 = c16 + imul_0(a00, b16) | 0;
  c32 = c32 + (c16 >>> 16 | 0) | 0;
  c16 = c16 & 65535;
  c32 = c32 + imul_0(a32, b00) | 0;
  c48 = c48 + (c32 >>> 16 | 0) | 0;
  c32 = c32 & 65535;
  c32 = c32 + imul_0(a16, b16) | 0;
  c48 = c48 + (c32 >>> 16 | 0) | 0;
  c32 = c32 & 65535;
  c32 = c32 + imul_0(a00, b32) | 0;
  c48 = c48 + (c32 >>> 16 | 0) | 0;
  c32 = c32 & 65535;
  c48 = c48 + (((imul_0(a48, b00) + imul_0(a32, b16) | 0) + imul_0(a16, b32) | 0) + imul_0(a00, b48) | 0) | 0;
  c48 = c48 & 65535;
  return new Long(c16 << 16 | c00, c48 << 16 | c32);
}
function divide(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  if (isZero(other)) {
    throw Exception_init_$Create$_0('division by zero');
  } else if (isZero(_this__u8e3s4)) {
    return get_ZERO();
  }
  if (equalsLong(_this__u8e3s4, get_MIN_VALUE())) {
    if (equalsLong(other, get_ONE()) || equalsLong(other, get_NEG_ONE())) {
      return get_MIN_VALUE();
    } else if (equalsLong(other, get_MIN_VALUE())) {
      return get_ONE();
    } else {
      var halfThis = shiftRight(_this__u8e3s4, 1);
      var approx = shiftLeft(divide(halfThis, other), 1);
      if (equalsLong(approx, get_ZERO())) {
        return isNegative(other) ? get_ONE() : get_NEG_ONE();
      } else {
        var rem = subtract(_this__u8e3s4, multiply(other, approx));
        return add(approx, divide(rem, other));
      }
    }
  } else if (equalsLong(other, get_MIN_VALUE())) {
    return get_ZERO();
  }
  if (isNegative(_this__u8e3s4)) {
    var tmp;
    if (isNegative(other)) {
      tmp = divide(negate(_this__u8e3s4), negate(other));
    } else {
      tmp = negate(divide(negate(_this__u8e3s4), other));
    }
    return tmp;
  } else if (isNegative(other)) {
    return negate(divide(_this__u8e3s4, negate(other)));
  }
  var res = get_ZERO();
  var rem_0 = _this__u8e3s4;
  while (greaterThanOrEqual(rem_0, other)) {
    var approxDouble = toNumber(rem_0) / toNumber(other);
    var approx2 = Math.max(1.0, Math.floor(approxDouble));
    var log2 = Math.ceil(Math.log(approx2) / Math.LN2);
    var delta = log2 <= 48 ? 1.0 : Math.pow(2.0, log2 - 48);
    var approxRes = fromNumber(approx2);
    var approxRem = multiply(approxRes, other);
    while (isNegative(approxRem) || greaterThan(approxRem, rem_0)) {
      approx2 = approx2 - delta;
      approxRes = fromNumber(approx2);
      approxRem = multiply(approxRes, other);
    }
    if (isZero(approxRes)) {
      approxRes = get_ONE();
    }
    res = add(res, approxRes);
    rem_0 = subtract(rem_0, approxRem);
  }
  return res;
}
function shiftLeft(_this__u8e3s4, numBits) {
  _init_properties_boxedLong_kt__v24qrw();
  var numBits_0 = numBits & 63;
  if (numBits_0 === 0) {
    return _this__u8e3s4;
  } else {
    if (numBits_0 < 32) {
      return new Long(_this__u8e3s4.low_1 << numBits_0, _this__u8e3s4.high_1 << numBits_0 | (_this__u8e3s4.low_1 >>> (32 - numBits_0 | 0) | 0));
    } else {
      return new Long(0, _this__u8e3s4.low_1 << (numBits_0 - 32 | 0));
    }
  }
}
function shiftRight(_this__u8e3s4, numBits) {
  _init_properties_boxedLong_kt__v24qrw();
  var numBits_0 = numBits & 63;
  if (numBits_0 === 0) {
    return _this__u8e3s4;
  } else {
    if (numBits_0 < 32) {
      return new Long(_this__u8e3s4.low_1 >>> numBits_0 | 0 | _this__u8e3s4.high_1 << (32 - numBits_0 | 0), _this__u8e3s4.high_1 >> numBits_0);
    } else {
      return new Long(_this__u8e3s4.high_1 >> (numBits_0 - 32 | 0), _this__u8e3s4.high_1 >= 0 ? 0 : -1);
    }
  }
}
function invert(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return new Long(~_this__u8e3s4.low_1, ~_this__u8e3s4.high_1);
}
function convertToInt(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.low_1;
}
function toNumber(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.high_1 * 4.294967296E9 + getLowBitsUnsigned(_this__u8e3s4);
}
function toStringImpl(_this__u8e3s4, radix) {
  _init_properties_boxedLong_kt__v24qrw();
  if (isZero(_this__u8e3s4)) {
    return '0';
  }
  if (isNegative(_this__u8e3s4)) {
    if (equalsLong(_this__u8e3s4, get_MIN_VALUE())) {
      var radixLong = fromInt(radix);
      var div = divide(_this__u8e3s4, radixLong);
      var rem = convertToInt(subtract(multiply(div, radixLong), _this__u8e3s4));
      var tmp = toStringImpl(div, radix);
      // Inline function 'kotlin.js.asDynamic' call
      // Inline function 'kotlin.js.unsafeCast' call
      return tmp + rem.toString(radix);
    } else {
      return '-' + toStringImpl(negate(_this__u8e3s4), radix);
    }
  }
  var digitsPerTime = radix === 2 ? 31 : radix <= 10 ? 9 : radix <= 21 ? 7 : radix <= 35 ? 6 : 5;
  var radixToPower = fromNumber(Math.pow(radix, digitsPerTime));
  var rem_0 = _this__u8e3s4;
  var result = '';
  while (true) {
    var remDiv = divide(rem_0, radixToPower);
    var intval = convertToInt(subtract(rem_0, multiply(remDiv, radixToPower)));
    // Inline function 'kotlin.js.asDynamic' call
    // Inline function 'kotlin.js.unsafeCast' call
    var digits = intval.toString(radix);
    rem_0 = remDiv;
    if (isZero(rem_0)) {
      return digits + result;
    } else {
      while (digits.length < digitsPerTime) {
        digits = '0' + digits;
      }
      result = digits + result;
    }
  }
}
function equalsLong(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.high_1 === other.high_1 && _this__u8e3s4.low_1 === other.low_1;
}
function hashCode(l) {
  _init_properties_boxedLong_kt__v24qrw();
  return l.low_1 ^ l.high_1;
}
function fromInt(value) {
  _init_properties_boxedLong_kt__v24qrw();
  return new Long(value, value < 0 ? -1 : 0);
}
function isNegative(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.high_1 < 0;
}
function isZero(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.high_1 === 0 && _this__u8e3s4.low_1 === 0;
}
function isOdd(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return (_this__u8e3s4.low_1 & 1) === 1;
}
function negate(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return add(invert(_this__u8e3s4), new Long(1, 0));
}
function lessThan(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  return compare(_this__u8e3s4, other) < 0;
}
function fromNumber(value) {
  _init_properties_boxedLong_kt__v24qrw();
  if (isNaN_0(value)) {
    return get_ZERO();
  } else if (value <= -9.223372036854776E18) {
    return get_MIN_VALUE();
  } else if (value + 1 >= 9.223372036854776E18) {
    return get_MAX_VALUE();
  } else if (value < 0) {
    return negate(fromNumber(-value));
  } else {
    var twoPwr32 = 4.294967296E9;
    // Inline function 'kotlin.js.jsBitwiseOr' call
    var tmp = value % twoPwr32 | 0;
    // Inline function 'kotlin.js.jsBitwiseOr' call
    var tmp$ret$1 = value / twoPwr32 | 0;
    return new Long(tmp, tmp$ret$1);
  }
}
function greaterThan(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  return compare(_this__u8e3s4, other) > 0;
}
function greaterThanOrEqual(_this__u8e3s4, other) {
  _init_properties_boxedLong_kt__v24qrw();
  return compare(_this__u8e3s4, other) >= 0;
}
function getLowBitsUnsigned(_this__u8e3s4) {
  _init_properties_boxedLong_kt__v24qrw();
  return _this__u8e3s4.low_1 >= 0 ? _this__u8e3s4.low_1 : 4.294967296E9 + _this__u8e3s4.low_1;
}
var properties_initialized_boxedLong_kt_lfwt2;
function _init_properties_boxedLong_kt__v24qrw() {
  if (!properties_initialized_boxedLong_kt_lfwt2) {
    properties_initialized_boxedLong_kt_lfwt2 = true;
    ZERO = fromInt(0);
    ONE = fromInt(1);
    NEG_ONE = fromInt(-1);
    MAX_VALUE = new Long(-1, 2147483647);
    MIN_VALUE = new Long(0, -2147483648);
    TWO_PWR_24_ = fromInt(16777216);
  }
}
function charSequenceGet(a, index) {
  var tmp;
  if (isString(a)) {
    tmp = charCodeAt(a, index);
  } else {
    tmp = a.get_kdzpvg_k$(index);
  }
  return tmp;
}
function isString(a) {
  return typeof a === 'string';
}
function charCodeAt(_this__u8e3s4, index) {
  // Inline function 'kotlin.js.asDynamic' call
  return _this__u8e3s4.charCodeAt(index);
}
function charSequenceLength(a) {
  var tmp;
  if (isString(a)) {
    // Inline function 'kotlin.js.asDynamic' call
    // Inline function 'kotlin.js.unsafeCast' call
    tmp = a.length;
  } else {
    tmp = a.get_length_g42xv3_k$();
  }
  return tmp;
}
function charSequenceSubSequence(a, startIndex, endIndex) {
  var tmp;
  if (isString(a)) {
    tmp = substring(a, startIndex, endIndex);
  } else {
    tmp = a.subSequence_hm5hnj_k$(startIndex, endIndex);
  }
  return tmp;
}
function arrayToString(array) {
  return joinToString(array, ', ', '[', ']', VOID, VOID, arrayToString$lambda);
}
function arrayToString$lambda(it) {
  return toString_1(it);
}
function compareTo(a, b) {
  var tmp;
  switch (typeof a) {
    case 'number':
      var tmp_0;
      if (typeof b === 'number') {
        tmp_0 = doubleCompareTo(a, b);
      } else {
        if (b instanceof Long) {
          tmp_0 = doubleCompareTo(a, toNumber(b));
        } else {
          tmp_0 = primitiveCompareTo(a, b);
        }
      }

      tmp = tmp_0;
      break;
    case 'string':
    case 'boolean':
    case 'bigint':
      tmp = primitiveCompareTo(a, b);
      break;
    default:
      tmp = compareToDoNotIntrinsicify(a, b);
      break;
  }
  return tmp;
}
function doubleCompareTo(a, b) {
  var tmp;
  if (a < b) {
    tmp = -1;
  } else if (a > b) {
    tmp = 1;
  } else if (a === b) {
    var tmp_0;
    if (a !== 0) {
      tmp_0 = 0;
    } else {
      // Inline function 'kotlin.js.asDynamic' call
      var ia = 1 / a;
      var tmp_1;
      // Inline function 'kotlin.js.asDynamic' call
      if (ia === 1 / b) {
        tmp_1 = 0;
      } else {
        if (ia < 0) {
          tmp_1 = -1;
        } else {
          tmp_1 = 1;
        }
      }
      tmp_0 = tmp_1;
    }
    tmp = tmp_0;
  } else if (a !== a) {
    tmp = b !== b ? 0 : 1;
  } else {
    tmp = -1;
  }
  return tmp;
}
function primitiveCompareTo(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function compareToDoNotIntrinsicify(a, b) {
  return a.compareTo_hpufkf_k$(b);
}
function identityHashCode(obj) {
  return getObjectHashCode(obj);
}
function getObjectHashCode(obj) {
  // Inline function 'kotlin.js.jsIn' call
  if (!('kotlinHashCodeValue$' in obj)) {
    var hash = calculateRandomHash();
    var descriptor = new Object();
    descriptor.value = hash;
    descriptor.enumerable = false;
    Object.defineProperty(obj, 'kotlinHashCodeValue$', descriptor);
  }
  // Inline function 'kotlin.js.unsafeCast' call
  return obj['kotlinHashCodeValue$'];
}
function calculateRandomHash() {
  // Inline function 'kotlin.js.jsBitwiseOr' call
  return Math.random() * 4.294967296E9 | 0;
}
function objectCreate(proto) {
  proto = proto === VOID ? null : proto;
  return Object.create(proto);
}
function defineProp(obj, name, getter, setter, enumerable) {
  return Object.defineProperty(obj, name, {configurable: true, get: getter, set: setter, enumerable: enumerable});
}
function toString_1(o) {
  var tmp;
  if (o == null) {
    tmp = 'null';
  } else if (isArrayish(o)) {
    tmp = '[...]';
  } else if (!(typeof o.toString === 'function')) {
    tmp = anyToString(o);
  } else {
    // Inline function 'kotlin.js.unsafeCast' call
    tmp = o.toString();
  }
  return tmp;
}
function anyToString(o) {
  return Object.prototype.toString.call(o);
}
function hashCode_0(obj) {
  if (obj == null)
    return 0;
  var typeOf = typeof obj;
  var tmp;
  switch (typeOf) {
    case 'object':
      tmp = 'function' === typeof obj.hashCode ? obj.hashCode() : getObjectHashCode(obj);
      break;
    case 'function':
      tmp = getObjectHashCode(obj);
      break;
    case 'number':
      tmp = getNumberHashCode(obj);
      break;
    case 'boolean':
      // Inline function 'kotlin.js.unsafeCast' call

      tmp = getBooleanHashCode(obj);
      break;
    case 'string':
      tmp = getStringHashCode(String(obj));
      break;
    case 'bigint':
      // Inline function 'kotlin.js.unsafeCast' call

      tmp = getBigIntHashCode(obj);
      break;
    case 'symbol':
      tmp = getSymbolHashCode(obj);
      break;
    default:
      tmp = function () {
        throw new Error('Unexpected typeof `' + typeOf + '`');
      }();
      break;
  }
  return tmp;
}
function getBooleanHashCode(value) {
  return value ? 1231 : 1237;
}
function getStringHashCode(str) {
  var hash = 0;
  var length = str.length;
  var inductionVariable = 0;
  var last = length - 1 | 0;
  if (inductionVariable <= last)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      // Inline function 'kotlin.js.asDynamic' call
      var code = str.charCodeAt(i);
      hash = imul_0(hash, 31) + code | 0;
    }
     while (!(i === last));
  return hash;
}
function getBigIntHashCode(value) {
  var shiftNumber = BigInt(32);
  var mask = BigInt(4.294967295E9);
  var bigNumber = abs(value);
  var hashCode = 0;
  var tmp;
  // Inline function 'kotlin.js.internal.isNegative' call
  if (value < 0) {
    tmp = -1;
  } else {
    tmp = 1;
  }
  var signum = tmp;
  $l$loop: while (true) {
    // Inline function 'kotlin.js.internal.isZero' call
    if (!!(bigNumber == 0)) {
      break $l$loop;
    }
    // Inline function 'kotlin.js.internal.and' call
    // Inline function 'kotlin.js.jsBitwiseAnd' call
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    // Inline function 'kotlin.js.internal.toNumber' call
    var self_0 = bigNumber & mask;
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    var chunk = Number(self_0);
    hashCode = imul_0(31, hashCode) + chunk | 0;
    // Inline function 'kotlin.js.internal.shr' call
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    bigNumber = bigNumber >> shiftNumber;
  }
  return imul_0(hashCode, signum);
}
function getSymbolHashCode(value) {
  var hashCodeMap = symbolIsSharable(value) ? getSymbolMap() : getSymbolWeakMap();
  var cachedHashCode = hashCodeMap.get(value);
  if (cachedHashCode !== VOID)
    return cachedHashCode;
  var hash = calculateRandomHash();
  hashCodeMap.set(value, hash);
  return hash;
}
function symbolIsSharable(symbol) {
  return Symbol.keyFor(symbol) != VOID;
}
function getSymbolMap() {
  if (symbolMap === VOID) {
    symbolMap = new Map();
  }
  return symbolMap;
}
function getSymbolWeakMap() {
  if (symbolWeakMap === VOID) {
    symbolWeakMap = new WeakMap();
  }
  return symbolWeakMap;
}
var symbolMap;
var symbolWeakMap;
function equals(obj1, obj2) {
  if (obj1 == null) {
    return obj2 == null;
  }
  if (obj2 == null) {
    return false;
  }
  if (typeof obj1 === 'object' && typeof obj1.equals === 'function') {
    return obj1.equals(obj2);
  }
  if (obj1 !== obj1) {
    return obj2 !== obj2;
  }
  if (typeof obj1 === 'number' && typeof obj2 === 'number') {
    var tmp;
    if (obj1 === obj2) {
      var tmp_0;
      if (obj1 !== 0) {
        tmp_0 = true;
      } else {
        // Inline function 'kotlin.js.asDynamic' call
        var tmp_1 = 1 / obj1;
        // Inline function 'kotlin.js.asDynamic' call
        tmp_0 = tmp_1 === 1 / obj2;
      }
      tmp = tmp_0;
    } else {
      tmp = false;
    }
    return tmp;
  }
  return obj1 === obj2;
}
function unboxIntrinsic(x) {
  var message = 'Should be lowered';
  throw IllegalStateException_init_$Create$_0(toString_1(message));
}
function captureStack(instance, constructorFunction) {
  if (Error.captureStackTrace != null) {
    Error.captureStackTrace(instance, constructorFunction);
  } else {
    // Inline function 'kotlin.js.asDynamic' call
    instance.stack = (new Error()).stack;
  }
}
function protoOf(constructor) {
  return constructor.prototype;
}
function defineMessage(message, cause) {
  var tmp;
  if (isUndefined(message)) {
    var tmp_0;
    if (isUndefined(cause)) {
      tmp_0 = message;
    } else {
      var tmp1_elvis_lhs = cause == null ? null : cause.toString();
      tmp_0 = tmp1_elvis_lhs == null ? VOID : tmp1_elvis_lhs;
    }
    tmp = tmp_0;
  } else {
    tmp = message == null ? VOID : message;
  }
  return tmp;
}
function isUndefined(value) {
  return value === VOID;
}
function extendThrowable(this_, message, cause) {
  defineFieldOnInstance(this_, 'message', defineMessage(message, cause));
  defineFieldOnInstance(this_, 'cause', cause);
  defineFieldOnInstance(this_, 'name', Object.getPrototypeOf(this_).constructor.name);
}
function defineFieldOnInstance(this_, name, value) {
  Object.defineProperty(this_, name, {configurable: true, writable: true, value: value});
}
function ensureNotNull(v) {
  var tmp;
  if (v == null) {
    THROW_NPE();
  } else {
    tmp = v;
  }
  return tmp;
}
function THROW_NPE() {
  throw NullPointerException_init_$Create$();
}
function noWhenBranchMatchedException() {
  throw NoWhenBranchMatchedException_init_$Create$();
}
function THROW_CCE() {
  throw ClassCastException_init_$Create$();
}
function THROW_IAE(msg) {
  throw IllegalArgumentException_init_$Create$_0(msg);
}
function createMetadata(kind, name, defaultConstructor, associatedObjectKey, associatedObjects, suspendArity) {
  var undef = VOID;
  var iid = kind === 'interface' ? generateInterfaceId() : VOID;
  return {kind: kind, simpleName: name, associatedObjectKey: associatedObjectKey, associatedObjects: associatedObjects, suspendArity: suspendArity, $kClass$: undef, defaultConstructor: defaultConstructor, iid: iid};
}
function generateInterfaceId() {
  if (globalInterfaceId === VOID) {
    globalInterfaceId = 0;
  }
  // Inline function 'kotlin.js.unsafeCast' call
  globalInterfaceId = globalInterfaceId + 1 | 0;
  // Inline function 'kotlin.js.unsafeCast' call
  return globalInterfaceId;
}
var globalInterfaceId;
function initMetadataForClass(ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects) {
  var kind = 'class';
  initMetadataFor(kind, ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects);
}
function initMetadataFor(kind, ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects) {
  if (!(parent == null)) {
    ctor.prototype = Object.create(parent.prototype);
    ctor.prototype.constructor = ctor;
  }
  var metadata = createMetadata(kind, name, defaultConstructor, associatedObjectKey, associatedObjects, suspendArity);
  ctor.$metadata$ = metadata;
  if (!(interfaces == null)) {
    var receiver = !equals(metadata.iid, VOID) ? ctor : ctor.prototype;
    receiver.$imask$ = implement(interfaces);
  }
}
function initMetadataForObject(ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects) {
  var kind = 'object';
  initMetadataFor(kind, ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects);
}
function initMetadataForInterface(ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects) {
  var kind = 'interface';
  initMetadataFor(kind, ctor, name, defaultConstructor, parent, interfaces, suspendArity, associatedObjectKey, associatedObjects);
}
function initMetadataForLambda(ctor, parent, interfaces, suspendArity) {
  initMetadataForClass(ctor, 'Lambda', VOID, parent, interfaces, suspendArity, VOID, VOID);
}
function initMetadataForCoroutine(ctor, parent, interfaces, suspendArity) {
  initMetadataForClass(ctor, 'Coroutine', VOID, parent, interfaces, suspendArity, VOID, VOID);
}
function initMetadataForFunctionReference(ctor, parent, interfaces, suspendArity) {
  initMetadataForClass(ctor, 'FunctionReference', VOID, parent, interfaces, suspendArity, VOID, VOID);
}
function initMetadataForCompanion(ctor, parent, interfaces, suspendArity) {
  initMetadataForObject(ctor, 'Companion', VOID, parent, interfaces, suspendArity, VOID, VOID);
}
function numberToInt(a) {
  var tmp;
  if (a instanceof Long) {
    tmp = convertToInt(a);
  } else {
    tmp = doubleToInt(a);
  }
  return tmp;
}
function doubleToInt(a) {
  var tmp;
  if (a > 2147483647) {
    tmp = 2147483647;
  } else if (a < -2147483648) {
    tmp = -2147483648;
  } else {
    // Inline function 'kotlin.js.jsBitwiseOr' call
    tmp = a | 0;
  }
  return tmp;
}
function numberRangeToNumber(start, endInclusive) {
  return new IntRange(start, endInclusive);
}
function isArrayish(o) {
  return isJsArray(o) || isView(o);
}
function isJsArray(obj) {
  // Inline function 'kotlin.js.unsafeCast' call
  return Array.isArray(obj);
}
function isInterface(obj, iface) {
  return isInterfaceImpl(obj, iface.$metadata$.iid);
}
function isInterfaceImpl(obj, iface) {
  // Inline function 'kotlin.js.unsafeCast' call
  var tmp0_elvis_lhs = obj.$imask$;
  var tmp;
  if (tmp0_elvis_lhs == null) {
    return false;
  } else {
    tmp = tmp0_elvis_lhs;
  }
  var mask = tmp;
  return isBitSet(mask, iface);
}
function isArray(obj) {
  var tmp;
  if (isJsArray(obj)) {
    // Inline function 'kotlin.js.asDynamic' call
    tmp = !obj.$type$;
  } else {
    tmp = false;
  }
  return tmp;
}
function isNumber(a) {
  var tmp;
  if (typeof a === 'number') {
    tmp = true;
  } else {
    tmp = a instanceof Long;
  }
  return tmp;
}
function isComparable(value) {
  var type = typeof value;
  return type === 'string' || type === 'boolean' || isNumber(value) || isInterface(value, Comparable);
}
function isCharSequence(value) {
  return typeof value === 'string' || isInterface(value, CharSequence);
}
function get_VOID() {
  _init_properties_void_kt__3zg9as();
  return VOID;
}
var VOID;
var properties_initialized_void_kt_e4ret2;
function _init_properties_void_kt__3zg9as() {
  if (!properties_initialized_void_kt_e4ret2) {
    properties_initialized_void_kt_e4ret2 = true;
    VOID = void 0;
  }
}
function copyOfRange(_this__u8e3s4, fromIndex, toIndex) {
  Companion_instance_4.checkRangeIndexes_mmy49x_k$(fromIndex, toIndex, _this__u8e3s4.length);
  // Inline function 'kotlin.js.asDynamic' call
  return _this__u8e3s4.slice(fromIndex, toIndex);
}
function asList(_this__u8e3s4) {
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  return new ArrayList(_this__u8e3s4);
}
function sort(_this__u8e3s4) {
  if (_this__u8e3s4.length > 1) {
    sortArray(_this__u8e3s4);
  }
}
function sortWith(_this__u8e3s4, comparator) {
  if (_this__u8e3s4.length > 1) {
    sortArrayWith(_this__u8e3s4, comparator);
  }
}
function copyOf(_this__u8e3s4, newSize) {
  // Inline function 'kotlin.require' call
  if (!(newSize >= 0)) {
    var message = 'Invalid new array size: ' + newSize + '.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  return fillFrom(_this__u8e3s4, new Int32Array(newSize));
}
function copyOf_0(_this__u8e3s4, newSize) {
  // Inline function 'kotlin.require' call
  if (!(newSize >= 0)) {
    var message = 'Invalid new array size: ' + newSize + '.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  return arrayCopyResize(_this__u8e3s4, newSize, null);
}
function reverse(_this__u8e3s4) {
  var midPoint = (_this__u8e3s4.get_size_woubt6_k$() / 2 | 0) - 1 | 0;
  if (midPoint < 0)
    return Unit_instance;
  var reverseIndex = get_lastIndex_2(_this__u8e3s4);
  var inductionVariable = 0;
  if (inductionVariable <= midPoint)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var tmp = _this__u8e3s4.get_c1px32_k$(index);
      _this__u8e3s4.set_82063s_k$(index, _this__u8e3s4.get_c1px32_k$(reverseIndex));
      _this__u8e3s4.set_82063s_k$(reverseIndex, tmp);
      reverseIndex = reverseIndex - 1 | 0;
    }
     while (!(index === midPoint));
}
function isDigitImpl(_this__u8e3s4) {
  return digitToIntImpl(_this__u8e3s4) >= 0;
}
function digitToIntImpl(_this__u8e3s4) {
  // Inline function 'kotlin.code' call
  var ch = Char__toInt_impl_vasixd(_this__u8e3s4);
  var index = binarySearchRange(Digit_getInstance().rangeStart_1, ch);
  var diff = ch - Digit_getInstance().rangeStart_1[index] | 0;
  return diff < 10 ? diff : -1;
}
function binarySearchRange(array, needle) {
  var bottom = 0;
  var top = array.length - 1 | 0;
  var middle = -1;
  var value = 0;
  while (bottom <= top) {
    middle = (bottom + top | 0) / 2 | 0;
    value = array[middle];
    if (needle > value)
      bottom = middle + 1 | 0;
    else if (needle === value)
      return middle;
    else
      top = middle - 1 | 0;
  }
  return middle - (needle < value ? 1 : 0) | 0;
}
function Digit() {
  Digit_instance = this;
  var tmp = this;
  // Inline function 'kotlin.intArrayOf' call
  tmp.rangeStart_1 = new Int32Array([48, 1632, 1776, 1984, 2406, 2534, 2662, 2790, 2918, 3046, 3174, 3302, 3430, 3558, 3664, 3792, 3872, 4160, 4240, 6112, 6160, 6470, 6608, 6784, 6800, 6992, 7088, 7232, 7248, 42528, 43216, 43264, 43472, 43504, 43600, 44016, 65296]);
}
var Digit_instance;
function Digit_getInstance() {
  if (Digit_instance == null)
    new Digit();
  return Digit_instance;
}
function isWhitespaceImpl(_this__u8e3s4) {
  // Inline function 'kotlin.code' call
  var ch = Char__toInt_impl_vasixd(_this__u8e3s4);
  return (9 <= ch ? ch <= 13 : false) || (28 <= ch ? ch <= 32 : false) || ch === 160 || (ch > 4096 && (ch === 5760 || (8192 <= ch ? ch <= 8202 : false) || ch === 8232 || ch === 8233 || ch === 8239 || ch === 8287 || ch === 12288));
}
function Comparator() {
}
function isNaN_0(_this__u8e3s4) {
  return !(_this__u8e3s4 === _this__u8e3s4);
}
function takeHighestOneBit(_this__u8e3s4) {
  var tmp;
  if (_this__u8e3s4 === 0) {
    tmp = 0;
  } else {
    // Inline function 'kotlin.countLeadingZeroBits' call
    tmp = 1 << (31 - clz32(_this__u8e3s4) | 0);
  }
  return tmp;
}
function Unit() {
}
protoOf(Unit).toString = function () {
  return 'kotlin.Unit';
};
var Unit_instance;
function Unit_getInstance() {
  return Unit_instance;
}
function collectionToArray(collection) {
  return collectionToArrayCommonImpl(collection);
}
function listOf(element) {
  // Inline function 'kotlin.arrayOf' call
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  var tmp$ret$2 = [element];
  return new ArrayList(tmp$ret$2);
}
function setOf(element) {
  return hashSetOf([element]);
}
function sort_0(_this__u8e3s4) {
  collectionsSort(_this__u8e3s4, naturalOrder());
}
function checkCountOverflow(count) {
  if (count < 0) {
    throwCountOverflow();
  }
  return count;
}
function sortWith_0(_this__u8e3s4, comparator) {
  collectionsSort(_this__u8e3s4, comparator);
}
function mapCapacity(expectedSize) {
  return expectedSize;
}
function checkIndexOverflow(index) {
  if (index < 0) {
    throwIndexOverflow();
  }
  return index;
}
function copyToArray(collection) {
  var tmp;
  // Inline function 'kotlin.js.asDynamic' call
  if (collection.toArray !== undefined) {
    // Inline function 'kotlin.js.asDynamic' call
    // Inline function 'kotlin.js.unsafeCast' call
    tmp = collection.toArray();
  } else {
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    tmp = collectionToArray(collection);
  }
  return tmp;
}
function collectionsSort(list, comparator) {
  if (list.get_size_woubt6_k$() <= 1)
    return Unit_instance;
  var array = copyToArray(list);
  sortArrayWith(array, comparator);
  var inductionVariable = 0;
  var last = array.length;
  if (inductionVariable < last)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      list.set_82063s_k$(i, array[i]);
    }
     while (inductionVariable < last);
}
function AbstractMutableCollection() {
  AbstractCollection.call(this);
}
protoOf(AbstractMutableCollection).addAll_h3ej1q_k$ = function (elements) {
  this.checkIsMutable_jn1ih0_k$();
  var modified = false;
  var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    if (this.add_utx5q5_k$(element))
      modified = true;
  }
  return modified;
};
protoOf(AbstractMutableCollection).toJSON = function () {
  return this.toArray();
};
protoOf(AbstractMutableCollection).checkIsMutable_jn1ih0_k$ = function () {
};
function IteratorImpl($outer) {
  this.$this_1 = $outer;
  this.index_1 = 0;
  this.last_1 = -1;
}
protoOf(IteratorImpl).hasNext_bitz1p_k$ = function () {
  return this.index_1 < this.$this_1.get_size_woubt6_k$();
};
protoOf(IteratorImpl).next_20eer_k$ = function () {
  if (!this.hasNext_bitz1p_k$())
    throw NoSuchElementException_init_$Create$();
  var tmp = this;
  var _unary__edvuaz = this.index_1;
  this.index_1 = _unary__edvuaz + 1 | 0;
  tmp.last_1 = _unary__edvuaz;
  return this.$this_1.get_c1px32_k$(this.last_1);
};
protoOf(IteratorImpl).remove_ldkf9o_k$ = function () {
  // Inline function 'kotlin.check' call
  if (!!(this.last_1 === -1)) {
    var message = 'Call next() or previous() before removing element from the iterator.';
    throw IllegalStateException_init_$Create$_0(toString_1(message));
  }
  this.$this_1.removeAt_6niowx_k$(this.last_1);
  this.index_1 = this.last_1;
  this.last_1 = -1;
};
function ListIteratorImpl($outer, index) {
  this.$this_2 = $outer;
  IteratorImpl.call(this, $outer);
  Companion_instance_4.checkPositionIndex_w4k0on_k$(index, this.$this_2.get_size_woubt6_k$());
  this.index_1 = index;
}
function SubList(list, fromIndex, toIndex) {
  AbstractMutableList.call(this);
  this.list_1 = list;
  this.fromIndex_1 = fromIndex;
  this._size_1 = 0;
  Companion_instance_4.checkRangeIndexes_mmy49x_k$(this.fromIndex_1, toIndex, this.list_1.get_size_woubt6_k$());
  this._size_1 = toIndex - this.fromIndex_1 | 0;
}
protoOf(SubList).add_dl6gt3_k$ = function (index, element) {
  Companion_instance_4.checkPositionIndex_w4k0on_k$(index, this._size_1);
  this.list_1.add_dl6gt3_k$(this.fromIndex_1 + index | 0, element);
  this._size_1 = this._size_1 + 1 | 0;
};
protoOf(SubList).get_c1px32_k$ = function (index) {
  Companion_instance_4.checkElementIndex_s0yg86_k$(index, this._size_1);
  return this.list_1.get_c1px32_k$(this.fromIndex_1 + index | 0);
};
protoOf(SubList).removeAt_6niowx_k$ = function (index) {
  Companion_instance_4.checkElementIndex_s0yg86_k$(index, this._size_1);
  var result = this.list_1.removeAt_6niowx_k$(this.fromIndex_1 + index | 0);
  this._size_1 = this._size_1 - 1 | 0;
  return result;
};
protoOf(SubList).set_82063s_k$ = function (index, element) {
  Companion_instance_4.checkElementIndex_s0yg86_k$(index, this._size_1);
  return this.list_1.set_82063s_k$(this.fromIndex_1 + index | 0, element);
};
protoOf(SubList).removeRange_sm1kzt_k$ = function (fromIndex, toIndex) {
  this.list_1.removeRange_sm1kzt_k$(this.fromIndex_1 + fromIndex | 0, this.fromIndex_1 + toIndex | 0);
  this._size_1 = this._size_1 - (toIndex - fromIndex | 0) | 0;
};
protoOf(SubList).get_size_woubt6_k$ = function () {
  return this._size_1;
};
protoOf(SubList).checkIsMutable_jn1ih0_k$ = function () {
  return this.list_1.checkIsMutable_jn1ih0_k$();
};
function AbstractMutableList$removeAll$lambda($elements) {
  return function (it) {
    return $elements.contains_aljjnj_k$(it);
  };
}
function AbstractMutableList() {
  AbstractMutableCollection.call(this);
  this.modCount_1 = 0;
}
protoOf(AbstractMutableList).add_utx5q5_k$ = function (element) {
  this.checkIsMutable_jn1ih0_k$();
  this.add_dl6gt3_k$(this.get_size_woubt6_k$(), element);
  return true;
};
protoOf(AbstractMutableList).addAll_h0epyi_k$ = function (index, elements) {
  Companion_instance_4.checkPositionIndex_w4k0on_k$(index, this.get_size_woubt6_k$());
  this.checkIsMutable_jn1ih0_k$();
  var _index = index;
  var changed = false;
  var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var e = _iterator__ex2g4s.next_20eer_k$();
    var _unary__edvuaz = _index;
    _index = _unary__edvuaz + 1 | 0;
    this.add_dl6gt3_k$(_unary__edvuaz, e);
    changed = true;
  }
  return changed;
};
protoOf(AbstractMutableList).clear_j9egeb_k$ = function () {
  this.checkIsMutable_jn1ih0_k$();
  this.removeRange_sm1kzt_k$(0, this.get_size_woubt6_k$());
};
protoOf(AbstractMutableList).removeAll_1fano1_k$ = function (elements) {
  this.checkIsMutable_jn1ih0_k$();
  return removeAll(this, AbstractMutableList$removeAll$lambda(elements));
};
protoOf(AbstractMutableList).iterator_jk1svi_k$ = function () {
  return new IteratorImpl(this);
};
protoOf(AbstractMutableList).contains_aljjnj_k$ = function (element) {
  return this.indexOf_si1fv9_k$(element) >= 0;
};
protoOf(AbstractMutableList).indexOf_si1fv9_k$ = function (element) {
  var tmp$ret$1;
  $l$block: {
    // Inline function 'kotlin.collections.indexOfFirst' call
    var index = 0;
    var _iterator__ex2g4s = this.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var item = _iterator__ex2g4s.next_20eer_k$();
      if (equals(item, element)) {
        tmp$ret$1 = index;
        break $l$block;
      }
      index = index + 1 | 0;
    }
    tmp$ret$1 = -1;
  }
  return tmp$ret$1;
};
protoOf(AbstractMutableList).listIterator_70e65o_k$ = function (index) {
  return new ListIteratorImpl(this, index);
};
protoOf(AbstractMutableList).subList_xle3r2_k$ = function (fromIndex, toIndex) {
  return new SubList(this, fromIndex, toIndex);
};
protoOf(AbstractMutableList).removeRange_sm1kzt_k$ = function (fromIndex, toIndex) {
  var iterator = this.listIterator_70e65o_k$(fromIndex);
  // Inline function 'kotlin.repeat' call
  var times = toIndex - fromIndex | 0;
  var inductionVariable = 0;
  if (inductionVariable < times)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      iterator.next_20eer_k$();
      iterator.remove_ldkf9o_k$();
    }
     while (inductionVariable < times);
};
protoOf(AbstractMutableList).equals = function (other) {
  if (other === this)
    return true;
  if (!(!(other == null) ? isInterface(other, KtList) : false))
    return false;
  return Companion_instance_4.orderedEquals_jt170c_k$(this, other);
};
protoOf(AbstractMutableList).hashCode = function () {
  return Companion_instance_4.orderedHashCode_srkix_k$(this);
};
function AbstractMutableMap() {
  AbstractMap.call(this);
  this.keysView_1 = null;
  this.valuesView_1 = null;
}
function AbstractMutableSet() {
  AbstractMutableCollection.call(this);
}
protoOf(AbstractMutableSet).equals = function (other) {
  if (other === this)
    return true;
  if (!(!(other == null) ? isInterface(other, KtSet) : false))
    return false;
  return Companion_instance_6.setEquals_mjzluv_k$(this, other);
};
protoOf(AbstractMutableSet).hashCode = function () {
  return Companion_instance_6.unorderedHashCode_8c2ypq_k$(this);
};
function arrayOfUninitializedElements(capacity) {
  // Inline function 'kotlin.require' call
  if (!(capacity >= 0)) {
    var message = 'capacity must be non-negative.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.arrayOfNulls' call
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  return Array(capacity);
}
function resetRange(_this__u8e3s4, fromIndex, toIndex) {
  // Inline function 'kotlin.js.nativeFill' call
  // Inline function 'kotlin.js.asDynamic' call
  _this__u8e3s4.fill(null, fromIndex, toIndex);
}
function copyOfUninitializedElements(_this__u8e3s4, newSize) {
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  return copyOf_0(_this__u8e3s4, newSize);
}
function resetAt(_this__u8e3s4, index) {
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  _this__u8e3s4[index] = null;
}
function Companion_1() {
  Companion_instance_1 = this;
  var tmp = this;
  // Inline function 'kotlin.also' call
  var this_0 = ArrayList_init_$Create$_0(0);
  this_0.isReadOnly_1 = true;
  tmp.Empty_1 = this_0;
}
var Companion_instance_1;
function Companion_getInstance_1() {
  if (Companion_instance_1 == null)
    new Companion_1();
  return Companion_instance_1;
}
function ArrayList_init_$Init$($this) {
  // Inline function 'kotlin.emptyArray' call
  var tmp$ret$0 = [];
  ArrayList.call($this, tmp$ret$0);
  return $this;
}
function ArrayList_init_$Create$() {
  return ArrayList_init_$Init$(objectCreate(protoOf(ArrayList)));
}
function ArrayList_init_$Init$_0(initialCapacity, $this) {
  // Inline function 'kotlin.emptyArray' call
  var tmp$ret$0 = [];
  ArrayList.call($this, tmp$ret$0);
  // Inline function 'kotlin.require' call
  if (!(initialCapacity >= 0)) {
    var message = 'Negative initial capacity: ' + initialCapacity;
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  return $this;
}
function ArrayList_init_$Create$_0(initialCapacity) {
  return ArrayList_init_$Init$_0(initialCapacity, objectCreate(protoOf(ArrayList)));
}
function ArrayList_init_$Init$_1(elements, $this) {
  // Inline function 'kotlin.collections.toTypedArray' call
  var tmp$ret$0 = copyToArray(elements);
  ArrayList.call($this, tmp$ret$0);
  return $this;
}
function ArrayList_init_$Create$_1(elements) {
  return ArrayList_init_$Init$_1(elements, objectCreate(protoOf(ArrayList)));
}
function increaseLength($this, amount) {
  var previous = $this.get_size_woubt6_k$();
  // Inline function 'kotlin.js.asDynamic' call
  $this.array_1.length = $this.get_size_woubt6_k$() + amount | 0;
  return previous;
}
function rangeCheck($this, index) {
  // Inline function 'kotlin.apply' call
  Companion_instance_4.checkElementIndex_s0yg86_k$(index, $this.get_size_woubt6_k$());
  return index;
}
function insertionRangeCheck($this, index) {
  // Inline function 'kotlin.apply' call
  Companion_instance_4.checkPositionIndex_w4k0on_k$(index, $this.get_size_woubt6_k$());
  return index;
}
function ArrayList(array) {
  Companion_getInstance_1();
  AbstractMutableList.call(this);
  this.array_1 = array;
  this.isReadOnly_1 = false;
}
protoOf(ArrayList).get_size_woubt6_k$ = function () {
  return this.array_1.length;
};
protoOf(ArrayList).get_c1px32_k$ = function (index) {
  var tmp = this.array_1[rangeCheck(this, index)];
  return (tmp == null ? true : !(tmp == null)) ? tmp : THROW_CCE();
};
protoOf(ArrayList).set_82063s_k$ = function (index, element) {
  this.checkIsMutable_jn1ih0_k$();
  rangeCheck(this, index);
  // Inline function 'kotlin.apply' call
  var this_0 = this.array_1[index];
  this.array_1[index] = element;
  var tmp = this_0;
  return (tmp == null ? true : !(tmp == null)) ? tmp : THROW_CCE();
};
protoOf(ArrayList).add_utx5q5_k$ = function (element) {
  this.checkIsMutable_jn1ih0_k$();
  // Inline function 'kotlin.js.asDynamic' call
  this.array_1.push(element);
  this.modCount_1 = this.modCount_1 + 1 | 0;
  return true;
};
protoOf(ArrayList).add_dl6gt3_k$ = function (index, element) {
  this.checkIsMutable_jn1ih0_k$();
  // Inline function 'kotlin.js.asDynamic' call
  this.array_1.splice(insertionRangeCheck(this, index), 0, element);
  this.modCount_1 = this.modCount_1 + 1 | 0;
};
protoOf(ArrayList).addAll_h3ej1q_k$ = function (elements) {
  this.checkIsMutable_jn1ih0_k$();
  if (elements.isEmpty_y1axqb_k$())
    return false;
  var offset = increaseLength(this, elements.get_size_woubt6_k$());
  // Inline function 'kotlin.collections.forEachIndexed' call
  var index = 0;
  var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    var _unary__edvuaz = index;
    index = _unary__edvuaz + 1 | 0;
    var index_0 = checkIndexOverflow(_unary__edvuaz);
    this.array_1[offset + index_0 | 0] = item;
  }
  this.modCount_1 = this.modCount_1 + 1 | 0;
  return true;
};
protoOf(ArrayList).addAll_h0epyi_k$ = function (index, elements) {
  this.checkIsMutable_jn1ih0_k$();
  insertionRangeCheck(this, index);
  if (index === this.get_size_woubt6_k$())
    return this.addAll_h3ej1q_k$(elements);
  if (elements.isEmpty_y1axqb_k$())
    return false;
  // Inline function 'kotlin.js.asDynamic' call
  // Inline function 'kotlin.js.unsafeCast' call
  var tail = this.array_1.splice(index);
  this.addAll_h3ej1q_k$(elements);
  var offset = increaseLength(this, tail.length);
  // Inline function 'kotlin.repeat' call
  var times = tail.length;
  var inductionVariable = 0;
  if (inductionVariable < times)
    do {
      var index_0 = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      this.array_1[offset + index_0 | 0] = tail[index_0];
    }
     while (inductionVariable < times);
  this.modCount_1 = this.modCount_1 + 1 | 0;
  return true;
};
protoOf(ArrayList).removeAt_6niowx_k$ = function (index) {
  this.checkIsMutable_jn1ih0_k$();
  rangeCheck(this, index);
  this.modCount_1 = this.modCount_1 + 1 | 0;
  var tmp;
  if (index === get_lastIndex_2(this)) {
    // Inline function 'kotlin.js.asDynamic' call
    tmp = this.array_1.pop();
  } else {
    // Inline function 'kotlin.js.asDynamic' call
    tmp = this.array_1.splice(index, 1)[0];
  }
  return tmp;
};
protoOf(ArrayList).removeRange_sm1kzt_k$ = function (fromIndex, toIndex) {
  this.checkIsMutable_jn1ih0_k$();
  this.modCount_1 = this.modCount_1 + 1 | 0;
  // Inline function 'kotlin.js.asDynamic' call
  this.array_1.splice(fromIndex, toIndex - fromIndex | 0);
};
protoOf(ArrayList).clear_j9egeb_k$ = function () {
  this.checkIsMutable_jn1ih0_k$();
  var tmp = this;
  // Inline function 'kotlin.emptyArray' call
  tmp.array_1 = [];
  this.modCount_1 = this.modCount_1 + 1 | 0;
};
protoOf(ArrayList).indexOf_si1fv9_k$ = function (element) {
  return indexOf_0(this.array_1, element);
};
protoOf(ArrayList).toString = function () {
  return arrayToString(this.array_1);
};
protoOf(ArrayList).toArray_jjyjqa_k$ = function () {
  return [].slice.call(this.array_1);
};
protoOf(ArrayList).toArray = function () {
  return this.toArray_jjyjqa_k$();
};
protoOf(ArrayList).checkIsMutable_jn1ih0_k$ = function () {
  if (this.isReadOnly_1)
    throw UnsupportedOperationException_init_$Create$();
};
var _stableSortingIsSupported;
function sortArray(array) {
  if (getStableSortingIsSupported()) {
    var comparison = sortArray$lambda;
    // Inline function 'kotlin.js.asDynamic' call
    array.sort(comparison);
  } else {
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    mergeSort(array, 0, get_lastIndex_1(array), naturalOrder());
  }
}
function sortArrayWith(array, comparator) {
  if (getStableSortingIsSupported()) {
    var comparison = sortArrayWith$lambda(comparator);
    // Inline function 'kotlin.js.asDynamic' call
    array.sort(comparison);
  } else {
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    mergeSort(array, 0, get_lastIndex_1(array), comparator);
  }
}
function getStableSortingIsSupported() {
  var tmp0_safe_receiver = _stableSortingIsSupported;
  if (tmp0_safe_receiver == null)
    null;
  else {
    // Inline function 'kotlin.let' call
    return tmp0_safe_receiver;
  }
  _stableSortingIsSupported = false;
  // Inline function 'kotlin.js.unsafeCast' call
  var array = [];
  var inductionVariable = 0;
  if (inductionVariable < 600)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      // Inline function 'kotlin.js.asDynamic' call
      array.push(index);
    }
     while (inductionVariable < 600);
  var comparison = getStableSortingIsSupported$lambda;
  // Inline function 'kotlin.js.asDynamic' call
  array.sort(comparison);
  var inductionVariable_0 = 1;
  var last = array.length;
  if (inductionVariable_0 < last)
    do {
      var index_0 = inductionVariable_0;
      inductionVariable_0 = inductionVariable_0 + 1 | 0;
      var a = array[index_0 - 1 | 0];
      var b = array[index_0];
      if ((a & 3) === (b & 3) && a >= b)
        return false;
    }
     while (inductionVariable_0 < last);
  _stableSortingIsSupported = true;
  return true;
}
function mergeSort(array, start, endInclusive, comparator) {
  // Inline function 'kotlin.arrayOfNulls' call
  var size = array.length;
  // Inline function 'kotlin.js.unsafeCast' call
  // Inline function 'kotlin.js.asDynamic' call
  var buffer = Array(size);
  var result = mergeSort_0(array, buffer, start, endInclusive, comparator);
  if (!(result === array)) {
    var inductionVariable = start;
    if (inductionVariable <= endInclusive)
      do {
        var i = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        array[i] = result[i];
      }
       while (!(i === endInclusive));
  }
}
function mergeSort_0(array, buffer, start, end, comparator) {
  if (start === end) {
    return array;
  }
  var median = (start + end | 0) / 2 | 0;
  var left = mergeSort_0(array, buffer, start, median, comparator);
  var right = mergeSort_0(array, buffer, median + 1 | 0, end, comparator);
  var target = left === buffer ? array : buffer;
  var leftIndex = start;
  var rightIndex = median + 1 | 0;
  var inductionVariable = start;
  if (inductionVariable <= end)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      if (leftIndex <= median && rightIndex <= end) {
        var leftValue = left[leftIndex];
        var rightValue = right[rightIndex];
        if (comparator.compare(leftValue, rightValue) <= 0) {
          target[i] = leftValue;
          leftIndex = leftIndex + 1 | 0;
        } else {
          target[i] = rightValue;
          rightIndex = rightIndex + 1 | 0;
        }
      } else if (leftIndex <= median) {
        target[i] = left[leftIndex];
        leftIndex = leftIndex + 1 | 0;
      } else {
        target[i] = right[rightIndex];
        rightIndex = rightIndex + 1 | 0;
      }
    }
     while (!(i === end));
  return target;
}
function sortArray$lambda(a, b) {
  return compareTo(a, b);
}
function sortArrayWith$lambda($comparator) {
  return function (a, b) {
    return $comparator.compare(a, b);
  };
}
function getStableSortingIsSupported$lambda(a, b) {
  return (a & 3) - (b & 3) | 0;
}
function HashMap_init_$Init$(internalMap, $this) {
  AbstractMutableMap.call($this);
  HashMap.call($this);
  $this.internalMap_1 = internalMap;
  return $this;
}
function HashMap_init_$Init$_0($this) {
  HashMap_init_$Init$(InternalHashMap_init_$Create$(), $this);
  return $this;
}
function HashMap_init_$Create$() {
  return HashMap_init_$Init$_0(objectCreate(protoOf(HashMap)));
}
protoOf(HashMap).containsKey_aw81wo_k$ = function (key) {
  return this.internalMap_1.contains_vbgn2f_k$(key);
};
protoOf(HashMap).get_entries_p20ztl_k$ = function () {
  var tmp0_elvis_lhs = this.entriesView_1;
  var tmp;
  if (tmp0_elvis_lhs == null) {
    // Inline function 'kotlin.also' call
    var this_0 = new HashMapEntrySet(this.internalMap_1);
    this.entriesView_1 = this_0;
    tmp = this_0;
  } else {
    tmp = tmp0_elvis_lhs;
  }
  return tmp;
};
protoOf(HashMap).get_wei43m_k$ = function (key) {
  return this.internalMap_1.get_wei43m_k$(key);
};
protoOf(HashMap).put_4fpzoq_k$ = function (key, value) {
  return this.internalMap_1.put_4fpzoq_k$(key, value);
};
protoOf(HashMap).get_size_woubt6_k$ = function () {
  return this.internalMap_1.get_size_woubt6_k$();
};
function HashMap() {
  this.entriesView_1 = null;
}
function HashMapEntrySet(backing) {
  HashMapEntrySetBase.call(this, backing);
}
protoOf(HashMapEntrySet).iterator_jk1svi_k$ = function () {
  return this.backing_1.entriesIterator_or017i_k$();
};
function HashMapEntrySetBase(backing) {
  AbstractMutableSet.call(this);
  this.backing_1 = backing;
}
protoOf(HashMapEntrySetBase).get_size_woubt6_k$ = function () {
  return this.backing_1.get_size_woubt6_k$();
};
protoOf(HashMapEntrySetBase).isEmpty_y1axqb_k$ = function () {
  return this.backing_1.get_size_woubt6_k$() === 0;
};
protoOf(HashMapEntrySetBase).contains_pftbw2_k$ = function (element) {
  return this.backing_1.containsEntry_jg6xfi_k$(element);
};
protoOf(HashMapEntrySetBase).contains_aljjnj_k$ = function (element) {
  if (!(!(element == null) ? isInterface(element, Entry) : false))
    return false;
  return this.contains_pftbw2_k$((!(element == null) ? isInterface(element, Entry) : false) ? element : THROW_CCE());
};
protoOf(HashMapEntrySetBase).add_k8z7xs_k$ = function (element) {
  throw UnsupportedOperationException_init_$Create$();
};
protoOf(HashMapEntrySetBase).add_utx5q5_k$ = function (element) {
  return this.add_k8z7xs_k$((!(element == null) ? isInterface(element, Entry) : false) ? element : THROW_CCE());
};
protoOf(HashMapEntrySetBase).addAll_h3ej1q_k$ = function (elements) {
  throw UnsupportedOperationException_init_$Create$();
};
protoOf(HashMapEntrySetBase).containsAll_bwkf3g_k$ = function (elements) {
  return this.backing_1.containsAllEntries_m9iqdx_k$(elements);
};
protoOf(HashMapEntrySetBase).checkIsMutable_jn1ih0_k$ = function () {
  return this.backing_1.checkIsMutable_h5js84_k$();
};
function HashSet_init_$Init$(map, $this) {
  AbstractMutableSet.call($this);
  HashSet.call($this);
  $this.internalMap_1 = map;
  return $this;
}
function HashSet_init_$Init$_0($this) {
  HashSet_init_$Init$(InternalHashMap_init_$Create$(), $this);
  return $this;
}
function HashSet_init_$Create$() {
  return HashSet_init_$Init$_0(objectCreate(protoOf(HashSet)));
}
function HashSet_init_$Init$_1(elements, $this) {
  HashSet_init_$Init$(InternalHashMap_init_$Create$_0(elements.get_size_woubt6_k$()), $this);
  var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    $this.internalMap_1.put_4fpzoq_k$(element, true);
  }
  return $this;
}
function HashSet_init_$Init$_2(initialCapacity, loadFactor, $this) {
  HashSet_init_$Init$(InternalHashMap_init_$Create$_1(initialCapacity, loadFactor), $this);
  return $this;
}
function HashSet_init_$Init$_3(initialCapacity, $this) {
  HashSet_init_$Init$_2(initialCapacity, 1.0, $this);
  return $this;
}
function HashSet_init_$Create$_0(initialCapacity) {
  return HashSet_init_$Init$_3(initialCapacity, objectCreate(protoOf(HashSet)));
}
protoOf(HashSet).add_utx5q5_k$ = function (element) {
  return this.internalMap_1.put_4fpzoq_k$(element, true) == null;
};
protoOf(HashSet).contains_aljjnj_k$ = function (element) {
  return this.internalMap_1.contains_vbgn2f_k$(element);
};
protoOf(HashSet).isEmpty_y1axqb_k$ = function () {
  return this.internalMap_1.get_size_woubt6_k$() === 0;
};
protoOf(HashSet).iterator_jk1svi_k$ = function () {
  return this.internalMap_1.keysIterator_mjslfm_k$();
};
protoOf(HashSet).get_size_woubt6_k$ = function () {
  return this.internalMap_1.get_size_woubt6_k$();
};
function HashSet() {
}
function computeHashSize($this, capacity) {
  return takeHighestOneBit(imul_0(coerceAtLeast(capacity, 1), 3));
}
function computeShift($this, hashSize) {
  // Inline function 'kotlin.countLeadingZeroBits' call
  return clz32(hashSize) + 1 | 0;
}
function checkForComodification($this) {
  if (!($this.map_1.modCount_1 === $this.expectedModCount_1))
    throw ConcurrentModificationException_init_$Create$_0('The backing map has been modified after this entry was obtained.');
}
function InternalHashMap_init_$Init$($this) {
  InternalHashMap_init_$Init$_0(8, $this);
  return $this;
}
function InternalHashMap_init_$Create$() {
  return InternalHashMap_init_$Init$(objectCreate(protoOf(InternalHashMap)));
}
function InternalHashMap_init_$Init$_0(initialCapacity, $this) {
  InternalHashMap.call($this, arrayOfUninitializedElements(initialCapacity), null, new Int32Array(initialCapacity), new Int32Array(computeHashSize(Companion_instance_2, initialCapacity)), 2, 0);
  return $this;
}
function InternalHashMap_init_$Create$_0(initialCapacity) {
  return InternalHashMap_init_$Init$_0(initialCapacity, objectCreate(protoOf(InternalHashMap)));
}
function InternalHashMap_init_$Init$_1(initialCapacity, loadFactor, $this) {
  InternalHashMap_init_$Init$_0(initialCapacity, $this);
  // Inline function 'kotlin.require' call
  if (!(loadFactor > 0)) {
    var message = 'Non-positive load factor: ' + loadFactor;
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  return $this;
}
function InternalHashMap_init_$Create$_1(initialCapacity, loadFactor) {
  return InternalHashMap_init_$Init$_1(initialCapacity, loadFactor, objectCreate(protoOf(InternalHashMap)));
}
function _get_capacity__a9k9f3($this) {
  return $this.keysArray_1.length;
}
function _get_hashSize__tftcho($this) {
  return $this.hashArray_1.length;
}
function registerModification($this) {
  $this.modCount_1 = $this.modCount_1 + 1 | 0;
}
function ensureExtraCapacity($this, n) {
  if (shouldCompact($this, n)) {
    compact($this, true);
  } else {
    ensureCapacity($this, $this.length_1 + n | 0);
  }
}
function shouldCompact($this, extraCapacity) {
  var spareCapacity = _get_capacity__a9k9f3($this) - $this.length_1 | 0;
  var gaps = $this.length_1 - $this.get_size_woubt6_k$() | 0;
  return spareCapacity < extraCapacity && (gaps + spareCapacity | 0) >= extraCapacity && gaps >= (_get_capacity__a9k9f3($this) / 4 | 0);
}
function ensureCapacity($this, minCapacity) {
  if (minCapacity < 0)
    throw RuntimeException_init_$Create$_0('too many elements');
  if (minCapacity > _get_capacity__a9k9f3($this)) {
    var newSize = Companion_instance_4.newCapacity_k5ozfy_k$(_get_capacity__a9k9f3($this), minCapacity);
    $this.keysArray_1 = copyOfUninitializedElements($this.keysArray_1, newSize);
    var tmp = $this;
    var tmp0_safe_receiver = $this.valuesArray_1;
    tmp.valuesArray_1 = tmp0_safe_receiver == null ? null : copyOfUninitializedElements(tmp0_safe_receiver, newSize);
    $this.presenceArray_1 = copyOf($this.presenceArray_1, newSize);
    var newHashSize = computeHashSize(Companion_instance_2, newSize);
    if (newHashSize > _get_hashSize__tftcho($this)) {
      rehash($this, newHashSize);
    }
  }
}
function allocateValuesArray($this) {
  var curValuesArray = $this.valuesArray_1;
  if (!(curValuesArray == null))
    return curValuesArray;
  var newValuesArray = arrayOfUninitializedElements(_get_capacity__a9k9f3($this));
  $this.valuesArray_1 = newValuesArray;
  return newValuesArray;
}
function hash($this, key) {
  return key == null ? 0 : imul_0(hashCode_0(key), -1640531527) >>> $this.hashShift_1 | 0;
}
function compact($this, updateHashArray) {
  var i = 0;
  var j = 0;
  var valuesArray = $this.valuesArray_1;
  while (i < $this.length_1) {
    var hash = $this.presenceArray_1[i];
    if (hash >= 0) {
      $this.keysArray_1[j] = $this.keysArray_1[i];
      if (!(valuesArray == null)) {
        valuesArray[j] = valuesArray[i];
      }
      if (updateHashArray) {
        $this.presenceArray_1[j] = hash;
        $this.hashArray_1[hash] = j + 1 | 0;
      }
      j = j + 1 | 0;
    }
    i = i + 1 | 0;
  }
  resetRange($this.keysArray_1, j, $this.length_1);
  if (valuesArray == null)
    null;
  else {
    resetRange(valuesArray, j, $this.length_1);
  }
  $this.length_1 = j;
}
function rehash($this, newHashSize) {
  registerModification($this);
  if ($this.length_1 > $this._size_1) {
    compact($this, false);
  }
  $this.hashArray_1 = new Int32Array(newHashSize);
  $this.hashShift_1 = computeShift(Companion_instance_2, newHashSize);
  var i = 0;
  while (i < $this.length_1) {
    var _unary__edvuaz = i;
    i = _unary__edvuaz + 1 | 0;
    if (!putRehash($this, _unary__edvuaz)) {
      throw IllegalStateException_init_$Create$_0('This cannot happen with fixed magic multiplier and grow-only hash array. Have object hashCodes changed?');
    }
  }
}
function putRehash($this, i) {
  var hash_0 = hash($this, $this.keysArray_1[i]);
  var probesLeft = $this.maxProbeDistance_1;
  while (true) {
    var index = $this.hashArray_1[hash_0];
    if (index === 0) {
      $this.hashArray_1[hash_0] = i + 1 | 0;
      $this.presenceArray_1[i] = hash_0;
      return true;
    }
    probesLeft = probesLeft - 1 | 0;
    if (probesLeft < 0)
      return false;
    var _unary__edvuaz = hash_0;
    hash_0 = _unary__edvuaz - 1 | 0;
    if (_unary__edvuaz === 0)
      hash_0 = _get_hashSize__tftcho($this) - 1 | 0;
  }
}
function findKey($this, key) {
  var hash_0 = hash($this, key);
  var probesLeft = $this.maxProbeDistance_1;
  while (true) {
    var index = $this.hashArray_1[hash_0];
    if (index === 0)
      return -1;
    if (index > 0 && equals($this.keysArray_1[index - 1 | 0], key))
      return index - 1 | 0;
    probesLeft = probesLeft - 1 | 0;
    if (probesLeft < 0)
      return -1;
    var _unary__edvuaz = hash_0;
    hash_0 = _unary__edvuaz - 1 | 0;
    if (_unary__edvuaz === 0)
      hash_0 = _get_hashSize__tftcho($this) - 1 | 0;
  }
}
function addKey($this, key) {
  $this.checkIsMutable_h5js84_k$();
  retry: while (true) {
    var hash_0 = hash($this, key);
    var tentativeMaxProbeDistance = coerceAtMost_0(imul_0($this.maxProbeDistance_1, 2), _get_hashSize__tftcho($this) / 2 | 0);
    var probeDistance = 0;
    while (true) {
      var index = $this.hashArray_1[hash_0];
      if (index <= 0) {
        if ($this.length_1 >= _get_capacity__a9k9f3($this)) {
          ensureExtraCapacity($this, 1);
          continue retry;
        }
        var _unary__edvuaz = $this.length_1;
        $this.length_1 = _unary__edvuaz + 1 | 0;
        var putIndex = _unary__edvuaz;
        $this.keysArray_1[putIndex] = key;
        $this.presenceArray_1[putIndex] = hash_0;
        $this.hashArray_1[hash_0] = putIndex + 1 | 0;
        $this._size_1 = $this._size_1 + 1 | 0;
        registerModification($this);
        if (probeDistance > $this.maxProbeDistance_1)
          $this.maxProbeDistance_1 = probeDistance;
        return putIndex;
      }
      if (equals($this.keysArray_1[index - 1 | 0], key)) {
        return -index | 0;
      }
      probeDistance = probeDistance + 1 | 0;
      if (probeDistance > tentativeMaxProbeDistance) {
        rehash($this, imul_0(_get_hashSize__tftcho($this), 2));
        continue retry;
      }
      var _unary__edvuaz_0 = hash_0;
      hash_0 = _unary__edvuaz_0 - 1 | 0;
      if (_unary__edvuaz_0 === 0)
        hash_0 = _get_hashSize__tftcho($this) - 1 | 0;
    }
  }
}
function removeEntryAt($this, index) {
  resetAt($this.keysArray_1, index);
  var tmp0_safe_receiver = $this.valuesArray_1;
  if (tmp0_safe_receiver == null)
    null;
  else {
    resetAt(tmp0_safe_receiver, index);
  }
  removeHashAt($this, $this.presenceArray_1[index]);
  $this.presenceArray_1[index] = -1;
  $this._size_1 = $this._size_1 - 1 | 0;
  registerModification($this);
}
function removeHashAt($this, removedHash) {
  var hash_0 = removedHash;
  var hole = removedHash;
  var probeDistance = 0;
  var patchAttemptsLeft = coerceAtMost_0(imul_0($this.maxProbeDistance_1, 2), _get_hashSize__tftcho($this) / 2 | 0);
  while (true) {
    var _unary__edvuaz = hash_0;
    hash_0 = _unary__edvuaz - 1 | 0;
    if (_unary__edvuaz === 0)
      hash_0 = _get_hashSize__tftcho($this) - 1 | 0;
    probeDistance = probeDistance + 1 | 0;
    if (probeDistance > $this.maxProbeDistance_1) {
      $this.hashArray_1[hole] = 0;
      return Unit_instance;
    }
    var index = $this.hashArray_1[hash_0];
    if (index === 0) {
      $this.hashArray_1[hole] = 0;
      return Unit_instance;
    }
    if (index < 0) {
      $this.hashArray_1[hole] = -1;
      hole = hash_0;
      probeDistance = 0;
    } else {
      var otherHash = hash($this, $this.keysArray_1[index - 1 | 0]);
      if (((otherHash - hash_0 | 0) & (_get_hashSize__tftcho($this) - 1 | 0)) >= probeDistance) {
        $this.hashArray_1[hole] = index;
        $this.presenceArray_1[index - 1 | 0] = hole;
        hole = hash_0;
        probeDistance = 0;
      }
    }
    patchAttemptsLeft = patchAttemptsLeft - 1 | 0;
    if (patchAttemptsLeft < 0) {
      $this.hashArray_1[hole] = -1;
      return Unit_instance;
    }
  }
}
function contentEquals($this, other) {
  return $this._size_1 === other.get_size_woubt6_k$() && $this.containsAllEntries_m9iqdx_k$(other.get_entries_p20ztl_k$());
}
function Companion_2() {
  this.MAGIC_1 = -1640531527;
  this.INITIAL_CAPACITY_1 = 8;
  this.INITIAL_MAX_PROBE_DISTANCE_1 = 2;
  this.TOMBSTONE_1 = -1;
}
var Companion_instance_2;
function Companion_getInstance_2() {
  return Companion_instance_2;
}
function Itr(map) {
  this.map_1 = map;
  this.index_1 = 0;
  this.lastIndex_1 = -1;
  this.expectedModCount_1 = this.map_1.modCount_1;
  this.initNext_evzkid_k$();
}
protoOf(Itr).initNext_evzkid_k$ = function () {
  while (this.index_1 < this.map_1.length_1 && this.map_1.presenceArray_1[this.index_1] < 0) {
    this.index_1 = this.index_1 + 1 | 0;
  }
};
protoOf(Itr).hasNext_bitz1p_k$ = function () {
  return this.index_1 < this.map_1.length_1;
};
protoOf(Itr).remove_ldkf9o_k$ = function () {
  this.checkForComodification_o4dljl_k$();
  // Inline function 'kotlin.check' call
  if (!!(this.lastIndex_1 === -1)) {
    var message = 'Call next() before removing element from the iterator.';
    throw IllegalStateException_init_$Create$_0(toString_1(message));
  }
  this.map_1.checkIsMutable_h5js84_k$();
  removeEntryAt(this.map_1, this.lastIndex_1);
  this.lastIndex_1 = -1;
  this.expectedModCount_1 = this.map_1.modCount_1;
};
protoOf(Itr).checkForComodification_o4dljl_k$ = function () {
  if (!(this.map_1.modCount_1 === this.expectedModCount_1))
    throw ConcurrentModificationException_init_$Create$();
};
function KeysItr(map) {
  Itr.call(this, map);
}
protoOf(KeysItr).next_20eer_k$ = function () {
  this.checkForComodification_o4dljl_k$();
  if (this.index_1 >= this.map_1.length_1)
    throw NoSuchElementException_init_$Create$();
  var tmp = this;
  var _unary__edvuaz = this.index_1;
  this.index_1 = _unary__edvuaz + 1 | 0;
  tmp.lastIndex_1 = _unary__edvuaz;
  var result = this.map_1.keysArray_1[this.lastIndex_1];
  this.initNext_evzkid_k$();
  return result;
};
function EntriesItr(map) {
  Itr.call(this, map);
}
protoOf(EntriesItr).next_20eer_k$ = function () {
  this.checkForComodification_o4dljl_k$();
  if (this.index_1 >= this.map_1.length_1)
    throw NoSuchElementException_init_$Create$();
  var tmp = this;
  var _unary__edvuaz = this.index_1;
  this.index_1 = _unary__edvuaz + 1 | 0;
  tmp.lastIndex_1 = _unary__edvuaz;
  var result = new EntryRef(this.map_1, this.lastIndex_1);
  this.initNext_evzkid_k$();
  return result;
};
protoOf(EntriesItr).nextHashCode_b13whm_k$ = function () {
  if (this.index_1 >= this.map_1.length_1)
    throw NoSuchElementException_init_$Create$();
  var tmp = this;
  var _unary__edvuaz = this.index_1;
  this.index_1 = _unary__edvuaz + 1 | 0;
  tmp.lastIndex_1 = _unary__edvuaz;
  // Inline function 'kotlin.hashCode' call
  var tmp0_safe_receiver = this.map_1.keysArray_1[this.lastIndex_1];
  var tmp1_elvis_lhs = tmp0_safe_receiver == null ? null : hashCode_0(tmp0_safe_receiver);
  var tmp_0 = tmp1_elvis_lhs == null ? 0 : tmp1_elvis_lhs;
  // Inline function 'kotlin.hashCode' call
  var tmp0_safe_receiver_0 = ensureNotNull(this.map_1.valuesArray_1)[this.lastIndex_1];
  var tmp1_elvis_lhs_0 = tmp0_safe_receiver_0 == null ? null : hashCode_0(tmp0_safe_receiver_0);
  var result = tmp_0 ^ (tmp1_elvis_lhs_0 == null ? 0 : tmp1_elvis_lhs_0);
  this.initNext_evzkid_k$();
  return result;
};
protoOf(EntriesItr).nextAppendString_konuli_k$ = function (sb) {
  if (this.index_1 >= this.map_1.length_1)
    throw NoSuchElementException_init_$Create$();
  var tmp = this;
  var _unary__edvuaz = this.index_1;
  this.index_1 = _unary__edvuaz + 1 | 0;
  tmp.lastIndex_1 = _unary__edvuaz;
  var key = this.map_1.keysArray_1[this.lastIndex_1];
  if (equals(key, this.map_1))
    sb.append_22ad7x_k$('(this Map)');
  else
    sb.append_t8pm91_k$(key);
  sb.append_58al37_k$(_Char___init__impl__6a9atx(61));
  var value = ensureNotNull(this.map_1.valuesArray_1)[this.lastIndex_1];
  if (equals(value, this.map_1))
    sb.append_22ad7x_k$('(this Map)');
  else
    sb.append_t8pm91_k$(value);
  this.initNext_evzkid_k$();
};
function EntryRef(map, index) {
  this.map_1 = map;
  this.index_1 = index;
  this.expectedModCount_1 = this.map_1.modCount_1;
}
protoOf(EntryRef).get_key_18j28a_k$ = function () {
  checkForComodification(this);
  return this.map_1.keysArray_1[this.index_1];
};
protoOf(EntryRef).get_value_j01efc_k$ = function () {
  checkForComodification(this);
  return ensureNotNull(this.map_1.valuesArray_1)[this.index_1];
};
protoOf(EntryRef).equals = function (other) {
  var tmp;
  var tmp_0;
  if (!(other == null) ? isInterface(other, Entry) : false) {
    tmp_0 = equals(other.get_key_18j28a_k$(), this.get_key_18j28a_k$());
  } else {
    tmp_0 = false;
  }
  if (tmp_0) {
    tmp = equals(other.get_value_j01efc_k$(), this.get_value_j01efc_k$());
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(EntryRef).hashCode = function () {
  // Inline function 'kotlin.hashCode' call
  var tmp0_safe_receiver = this.get_key_18j28a_k$();
  var tmp1_elvis_lhs = tmp0_safe_receiver == null ? null : hashCode_0(tmp0_safe_receiver);
  var tmp = tmp1_elvis_lhs == null ? 0 : tmp1_elvis_lhs;
  // Inline function 'kotlin.hashCode' call
  var tmp0_safe_receiver_0 = this.get_value_j01efc_k$();
  var tmp1_elvis_lhs_0 = tmp0_safe_receiver_0 == null ? null : hashCode_0(tmp0_safe_receiver_0);
  return tmp ^ (tmp1_elvis_lhs_0 == null ? 0 : tmp1_elvis_lhs_0);
};
protoOf(EntryRef).toString = function () {
  return toString_0(this.get_key_18j28a_k$()) + '=' + toString_0(this.get_value_j01efc_k$());
};
function InternalHashMap(keysArray, valuesArray, presenceArray, hashArray, maxProbeDistance, length) {
  this.keysArray_1 = keysArray;
  this.valuesArray_1 = valuesArray;
  this.presenceArray_1 = presenceArray;
  this.hashArray_1 = hashArray;
  this.maxProbeDistance_1 = maxProbeDistance;
  this.length_1 = length;
  this.hashShift_1 = computeShift(Companion_instance_2, _get_hashSize__tftcho(this));
  this.modCount_1 = 0;
  this._size_1 = 0;
  this.isReadOnly_1 = false;
}
protoOf(InternalHashMap).get_size_woubt6_k$ = function () {
  return this._size_1;
};
protoOf(InternalHashMap).get_wei43m_k$ = function (key) {
  var index = findKey(this, key);
  if (index < 0)
    return null;
  return ensureNotNull(this.valuesArray_1)[index];
};
protoOf(InternalHashMap).contains_vbgn2f_k$ = function (key) {
  return findKey(this, key) >= 0;
};
protoOf(InternalHashMap).put_4fpzoq_k$ = function (key, value) {
  var index = addKey(this, key);
  var valuesArray = allocateValuesArray(this);
  if (index < 0) {
    var oldValue = valuesArray[(-index | 0) - 1 | 0];
    valuesArray[(-index | 0) - 1 | 0] = value;
    return oldValue;
  } else {
    valuesArray[index] = value;
    return null;
  }
};
protoOf(InternalHashMap).equals = function (other) {
  var tmp;
  if (other === this) {
    tmp = true;
  } else {
    var tmp_0;
    if (!(other == null) ? isInterface(other, KtMap) : false) {
      tmp_0 = contentEquals(this, other);
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  }
  return tmp;
};
protoOf(InternalHashMap).hashCode = function () {
  var result = 0;
  var it = this.entriesIterator_or017i_k$();
  while (it.hasNext_bitz1p_k$()) {
    result = result + it.nextHashCode_b13whm_k$() | 0;
  }
  return result;
};
protoOf(InternalHashMap).toString = function () {
  var sb = StringBuilder_init_$Create$(2 + imul_0(this._size_1, 3) | 0);
  sb.append_22ad7x_k$('{');
  var i = 0;
  var it = this.entriesIterator_or017i_k$();
  while (it.hasNext_bitz1p_k$()) {
    if (i > 0) {
      sb.append_22ad7x_k$(', ');
    }
    it.nextAppendString_konuli_k$(sb);
    i = i + 1 | 0;
  }
  sb.append_22ad7x_k$('}');
  return sb.toString();
};
protoOf(InternalHashMap).checkIsMutable_h5js84_k$ = function () {
  if (this.isReadOnly_1)
    throw UnsupportedOperationException_init_$Create$();
};
protoOf(InternalHashMap).containsEntry_jg6xfi_k$ = function (entry) {
  var index = findKey(this, entry.get_key_18j28a_k$());
  if (index < 0)
    return false;
  return equals(ensureNotNull(this.valuesArray_1)[index], entry.get_value_j01efc_k$());
};
protoOf(InternalHashMap).containsOtherEntry_yvdc55_k$ = function (entry) {
  return this.containsEntry_jg6xfi_k$(isInterface(entry, Entry) ? entry : THROW_CCE());
};
protoOf(InternalHashMap).keysIterator_mjslfm_k$ = function () {
  return new KeysItr(this);
};
protoOf(InternalHashMap).entriesIterator_or017i_k$ = function () {
  return new EntriesItr(this);
};
function InternalMap() {
}
function LinkedHashMap_init_$Init$($this) {
  HashMap_init_$Init$_0($this);
  LinkedHashMap.call($this);
  return $this;
}
function LinkedHashMap_init_$Create$() {
  return LinkedHashMap_init_$Init$(objectCreate(protoOf(LinkedHashMap)));
}
function LinkedHashMap() {
}
function LinkedHashSet_init_$Init$($this) {
  HashSet_init_$Init$_0($this);
  LinkedHashSet.call($this);
  return $this;
}
function LinkedHashSet_init_$Create$() {
  return LinkedHashSet_init_$Init$(objectCreate(protoOf(LinkedHashSet)));
}
function LinkedHashSet_init_$Init$_0(elements, $this) {
  HashSet_init_$Init$_1(elements, $this);
  LinkedHashSet.call($this);
  return $this;
}
function LinkedHashSet_init_$Create$_0(elements) {
  return LinkedHashSet_init_$Init$_0(elements, objectCreate(protoOf(LinkedHashSet)));
}
function LinkedHashSet_init_$Init$_1(initialCapacity, loadFactor, $this) {
  HashSet_init_$Init$_2(initialCapacity, loadFactor, $this);
  LinkedHashSet.call($this);
  return $this;
}
function LinkedHashSet_init_$Init$_2(initialCapacity, $this) {
  LinkedHashSet_init_$Init$_1(initialCapacity, 1.0, $this);
  return $this;
}
function LinkedHashSet_init_$Create$_1(initialCapacity) {
  return LinkedHashSet_init_$Init$_2(initialCapacity, objectCreate(protoOf(LinkedHashSet)));
}
protoOf(LinkedHashSet).checkIsMutable_jn1ih0_k$ = function () {
  return this.internalMap_1.checkIsMutable_h5js84_k$();
};
function LinkedHashSet() {
}
function RandomAccess() {
}
function CoroutineImpl(resultContinuation) {
  InterceptedCoroutine.call(this);
  this.resultContinuation_1 = resultContinuation;
  this.state_1 = 0;
  this.exceptionState_1 = 0;
  this.result_1 = null;
  this.exception_1 = null;
  this.finallyPath_1 = null;
  var tmp = this;
  var tmp0_safe_receiver = this.resultContinuation_1;
  tmp._context_1 = tmp0_safe_receiver == null ? null : tmp0_safe_receiver.get_context_h02k06_k$();
}
protoOf(CoroutineImpl).get_context_h02k06_k$ = function () {
  return ensureNotNull(this._context_1);
};
protoOf(CoroutineImpl).resumeWith_b9cu3x_k$ = function (result) {
  var current = this;
  // Inline function 'kotlin.Result.getOrNull' call
  var tmp;
  if (_Result___get_isFailure__impl__jpiriv(result)) {
    tmp = null;
  } else {
    var tmp_0 = _Result___get_value__impl__bjfvqg(result);
    tmp = (tmp_0 == null ? true : !(tmp_0 == null)) ? tmp_0 : THROW_CCE();
  }
  var currentResult = tmp;
  var currentException = Result__exceptionOrNull_impl_p6xea9(result);
  while (true) {
    // Inline function 'kotlin.with' call
    var $this$with = current;
    if (currentException == null) {
      $this$with.result_1 = currentResult;
    } else {
      $this$with.state_1 = $this$with.exceptionState_1;
      $this$with.exception_1 = currentException;
    }
    try {
      var outcome = $this$with.doResume_5yljmg_k$();
      if (outcome === get_COROUTINE_SUSPENDED())
        return Unit_instance;
      currentResult = outcome;
      currentException = null;
    } catch ($p) {
      var exception = $p;
      currentResult = null;
      // Inline function 'kotlin.js.unsafeCast' call
      currentException = exception;
    }
    $this$with.releaseIntercepted_5cyqh6_k$();
    var completion = ensureNotNull($this$with.resultContinuation_1);
    if (completion instanceof CoroutineImpl) {
      current = completion;
    } else {
      if (!(currentException == null)) {
        // Inline function 'kotlin.coroutines.resumeWithException' call
        // Inline function 'kotlin.Companion.failure' call
        var exception_0 = ensureNotNull(currentException);
        var tmp$ret$2 = _Result___init__impl__xyqfz8(createFailure(exception_0));
        completion.resumeWith_dtxwbr_k$(tmp$ret$2);
      } else {
        // Inline function 'kotlin.coroutines.resume' call
        // Inline function 'kotlin.Companion.success' call
        var value = currentResult;
        var tmp$ret$4 = _Result___init__impl__xyqfz8(value);
        completion.resumeWith_dtxwbr_k$(tmp$ret$4);
      }
      return Unit_instance;
    }
  }
};
protoOf(CoroutineImpl).resumeWith_dtxwbr_k$ = function (result) {
  return this.resumeWith_b9cu3x_k$(result);
};
function CompletedContinuation() {
}
protoOf(CompletedContinuation).get_context_h02k06_k$ = function () {
  var message = 'This continuation is already complete';
  throw IllegalStateException_init_$Create$_0(toString_1(message));
};
protoOf(CompletedContinuation).resumeWith_b9cu3x_k$ = function (result) {
  // Inline function 'kotlin.error' call
  var message = 'This continuation is already complete';
  throw IllegalStateException_init_$Create$_0(toString_1(message));
};
protoOf(CompletedContinuation).resumeWith_dtxwbr_k$ = function (result) {
  return this.resumeWith_b9cu3x_k$(result);
};
protoOf(CompletedContinuation).toString = function () {
  return 'This continuation is already complete';
};
var CompletedContinuation_instance;
function CompletedContinuation_getInstance() {
  return CompletedContinuation_instance;
}
function InterceptedCoroutine() {
  this._intercepted_1 = null;
}
protoOf(InterceptedCoroutine).releaseIntercepted_5cyqh6_k$ = function () {
  var intercepted = this._intercepted_1;
  if (!(intercepted == null) && !(intercepted === this)) {
    ensureNotNull(this.get_context_h02k06_k$().get_y2st91_k$(Key_instance)).releaseInterceptedContinuation_rgafzi_k$(intercepted);
  }
  this._intercepted_1 = CompletedContinuation_instance;
};
function createCoroutineUnintercepted(_this__u8e3s4, receiver, completion) {
  // Inline function 'kotlin.coroutines.intrinsics.createCoroutineFromSuspendFunction' call
  return new createCoroutineUnintercepted$$inlined$createCoroutineFromSuspendFunction$1(completion, _this__u8e3s4, receiver, completion);
}
function invokeSuspendSuperTypeWithReceiver(_this__u8e3s4, receiver, completion) {
  throw new NotImplementedError('It is intrinsic method');
}
function createCoroutineUnintercepted$$inlined$createCoroutineFromSuspendFunction$1($completion, $this_createCoroutineUnintercepted, $receiver, $completion$1) {
  this.$this_createCoroutineUnintercepted_1 = $this_createCoroutineUnintercepted;
  this.$receiver_1 = $receiver;
  this.$completion_1 = $completion$1;
  CoroutineImpl.call(this, isInterface($completion, Continuation) ? $completion : THROW_CCE());
}
protoOf(createCoroutineUnintercepted$$inlined$createCoroutineFromSuspendFunction$1).doResume_5yljmg_k$ = function () {
  if (this.exception_1 != null)
    throw this.exception_1;
  // Inline function 'kotlin.js.asDynamic' call
  var a = this.$this_createCoroutineUnintercepted_1;
  return typeof a === 'function' ? a(this.$receiver_1, this.$completion_1) : this.$this_createCoroutineUnintercepted_1.invoke_qns8j1_k$(this.$receiver_1, this.$completion_1);
};
function Exception_init_$Init$($this) {
  extendThrowable($this);
  Exception.call($this);
  return $this;
}
function Exception_init_$Create$() {
  var tmp = Exception_init_$Init$(objectCreate(protoOf(Exception)));
  captureStack(tmp, Exception_init_$Create$);
  return tmp;
}
function Exception_init_$Init$_0(message, $this) {
  extendThrowable($this, message);
  Exception.call($this);
  return $this;
}
function Exception_init_$Create$_0(message) {
  var tmp = Exception_init_$Init$_0(message, objectCreate(protoOf(Exception)));
  captureStack(tmp, Exception_init_$Create$_0);
  return tmp;
}
function Exception() {
  captureStack(this, Exception);
}
function IllegalArgumentException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  IllegalArgumentException.call($this);
  return $this;
}
function IllegalArgumentException_init_$Create$() {
  var tmp = IllegalArgumentException_init_$Init$(objectCreate(protoOf(IllegalArgumentException)));
  captureStack(tmp, IllegalArgumentException_init_$Create$);
  return tmp;
}
function IllegalArgumentException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  IllegalArgumentException.call($this);
  return $this;
}
function IllegalArgumentException_init_$Create$_0(message) {
  var tmp = IllegalArgumentException_init_$Init$_0(message, objectCreate(protoOf(IllegalArgumentException)));
  captureStack(tmp, IllegalArgumentException_init_$Create$_0);
  return tmp;
}
function IllegalArgumentException() {
  captureStack(this, IllegalArgumentException);
}
function IllegalStateException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  IllegalStateException.call($this);
  return $this;
}
function IllegalStateException_init_$Create$() {
  var tmp = IllegalStateException_init_$Init$(objectCreate(protoOf(IllegalStateException)));
  captureStack(tmp, IllegalStateException_init_$Create$);
  return tmp;
}
function IllegalStateException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  IllegalStateException.call($this);
  return $this;
}
function IllegalStateException_init_$Create$_0(message) {
  var tmp = IllegalStateException_init_$Init$_0(message, objectCreate(protoOf(IllegalStateException)));
  captureStack(tmp, IllegalStateException_init_$Create$_0);
  return tmp;
}
function IllegalStateException() {
  captureStack(this, IllegalStateException);
}
function UnsupportedOperationException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  UnsupportedOperationException.call($this);
  return $this;
}
function UnsupportedOperationException_init_$Create$() {
  var tmp = UnsupportedOperationException_init_$Init$(objectCreate(protoOf(UnsupportedOperationException)));
  captureStack(tmp, UnsupportedOperationException_init_$Create$);
  return tmp;
}
function UnsupportedOperationException() {
  captureStack(this, UnsupportedOperationException);
}
function RuntimeException_init_$Init$($this) {
  Exception_init_$Init$($this);
  RuntimeException.call($this);
  return $this;
}
function RuntimeException_init_$Create$() {
  var tmp = RuntimeException_init_$Init$(objectCreate(protoOf(RuntimeException)));
  captureStack(tmp, RuntimeException_init_$Create$);
  return tmp;
}
function RuntimeException_init_$Init$_0(message, $this) {
  Exception_init_$Init$_0(message, $this);
  RuntimeException.call($this);
  return $this;
}
function RuntimeException_init_$Create$_0(message) {
  var tmp = RuntimeException_init_$Init$_0(message, objectCreate(protoOf(RuntimeException)));
  captureStack(tmp, RuntimeException_init_$Create$_0);
  return tmp;
}
function RuntimeException() {
  captureStack(this, RuntimeException);
}
function NoSuchElementException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  NoSuchElementException.call($this);
  return $this;
}
function NoSuchElementException_init_$Create$() {
  var tmp = NoSuchElementException_init_$Init$(objectCreate(protoOf(NoSuchElementException)));
  captureStack(tmp, NoSuchElementException_init_$Create$);
  return tmp;
}
function NoSuchElementException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  NoSuchElementException.call($this);
  return $this;
}
function NoSuchElementException_init_$Create$_0(message) {
  var tmp = NoSuchElementException_init_$Init$_0(message, objectCreate(protoOf(NoSuchElementException)));
  captureStack(tmp, NoSuchElementException_init_$Create$_0);
  return tmp;
}
function NoSuchElementException() {
  captureStack(this, NoSuchElementException);
}
function Error_init_$Init$($this) {
  extendThrowable($this);
  Error_0.call($this);
  return $this;
}
function Error_init_$Create$() {
  var tmp = Error_init_$Init$(objectCreate(protoOf(Error_0)));
  captureStack(tmp, Error_init_$Create$);
  return tmp;
}
function Error_init_$Init$_0(message, $this) {
  extendThrowable($this, message);
  Error_0.call($this);
  return $this;
}
function Error_0() {
  captureStack(this, Error_0);
}
function IndexOutOfBoundsException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  IndexOutOfBoundsException.call($this);
  return $this;
}
function IndexOutOfBoundsException_init_$Create$() {
  var tmp = IndexOutOfBoundsException_init_$Init$(objectCreate(protoOf(IndexOutOfBoundsException)));
  captureStack(tmp, IndexOutOfBoundsException_init_$Create$);
  return tmp;
}
function IndexOutOfBoundsException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  IndexOutOfBoundsException.call($this);
  return $this;
}
function IndexOutOfBoundsException_init_$Create$_0(message) {
  var tmp = IndexOutOfBoundsException_init_$Init$_0(message, objectCreate(protoOf(IndexOutOfBoundsException)));
  captureStack(tmp, IndexOutOfBoundsException_init_$Create$_0);
  return tmp;
}
function IndexOutOfBoundsException() {
  captureStack(this, IndexOutOfBoundsException);
}
function ConcurrentModificationException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  ConcurrentModificationException.call($this);
  return $this;
}
function ConcurrentModificationException_init_$Create$() {
  var tmp = ConcurrentModificationException_init_$Init$(objectCreate(protoOf(ConcurrentModificationException)));
  captureStack(tmp, ConcurrentModificationException_init_$Create$);
  return tmp;
}
function ConcurrentModificationException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  ConcurrentModificationException.call($this);
  return $this;
}
function ConcurrentModificationException_init_$Create$_0(message) {
  var tmp = ConcurrentModificationException_init_$Init$_0(message, objectCreate(protoOf(ConcurrentModificationException)));
  captureStack(tmp, ConcurrentModificationException_init_$Create$_0);
  return tmp;
}
function ConcurrentModificationException() {
  captureStack(this, ConcurrentModificationException);
}
function ArithmeticException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  ArithmeticException.call($this);
  return $this;
}
function ArithmeticException_init_$Create$() {
  var tmp = ArithmeticException_init_$Init$(objectCreate(protoOf(ArithmeticException)));
  captureStack(tmp, ArithmeticException_init_$Create$);
  return tmp;
}
function ArithmeticException_init_$Init$_0(message, $this) {
  RuntimeException_init_$Init$_0(message, $this);
  ArithmeticException.call($this);
  return $this;
}
function ArithmeticException_init_$Create$_0(message) {
  var tmp = ArithmeticException_init_$Init$_0(message, objectCreate(protoOf(ArithmeticException)));
  captureStack(tmp, ArithmeticException_init_$Create$_0);
  return tmp;
}
function ArithmeticException() {
  captureStack(this, ArithmeticException);
}
function NullPointerException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  NullPointerException.call($this);
  return $this;
}
function NullPointerException_init_$Create$() {
  var tmp = NullPointerException_init_$Init$(objectCreate(protoOf(NullPointerException)));
  captureStack(tmp, NullPointerException_init_$Create$);
  return tmp;
}
function NullPointerException() {
  captureStack(this, NullPointerException);
}
function NoWhenBranchMatchedException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  NoWhenBranchMatchedException.call($this);
  return $this;
}
function NoWhenBranchMatchedException_init_$Create$() {
  var tmp = NoWhenBranchMatchedException_init_$Init$(objectCreate(protoOf(NoWhenBranchMatchedException)));
  captureStack(tmp, NoWhenBranchMatchedException_init_$Create$);
  return tmp;
}
function NoWhenBranchMatchedException() {
  captureStack(this, NoWhenBranchMatchedException);
}
function ClassCastException_init_$Init$($this) {
  RuntimeException_init_$Init$($this);
  ClassCastException.call($this);
  return $this;
}
function ClassCastException_init_$Create$() {
  var tmp = ClassCastException_init_$Init$(objectCreate(protoOf(ClassCastException)));
  captureStack(tmp, ClassCastException_init_$Create$);
  return tmp;
}
function ClassCastException() {
  captureStack(this, ClassCastException);
}
function fillFrom(src, dst) {
  var srcLen = src.length;
  var dstLen = dst.length;
  var index = 0;
  // Inline function 'kotlin.js.unsafeCast' call
  var arr = dst;
  while (index < srcLen && index < dstLen) {
    var tmp = index;
    var _unary__edvuaz = index;
    index = _unary__edvuaz + 1 | 0;
    arr[tmp] = src[_unary__edvuaz];
  }
  return dst;
}
function arrayCopyResize(source, newSize, defaultValue) {
  // Inline function 'kotlin.js.unsafeCast' call
  var result = source.slice(0, newSize);
  // Inline function 'kotlin.copyArrayType' call
  if (source.$type$ !== undefined) {
    result.$type$ = source.$type$;
  }
  var index = source.length;
  if (newSize > index) {
    // Inline function 'kotlin.js.asDynamic' call
    result.length = newSize;
    while (index < newSize) {
      var _unary__edvuaz = index;
      index = _unary__edvuaz + 1 | 0;
      result[_unary__edvuaz] = defaultValue;
    }
  }
  return result;
}
function abs_0(n) {
  return n < 0 ? -n | 0 | 0 : n;
}
function roundToInt(_this__u8e3s4) {
  var tmp;
  if (isNaN_0(_this__u8e3s4)) {
    throw IllegalArgumentException_init_$Create$_0('Cannot round NaN value.');
  } else if (_this__u8e3s4 > 2147483647) {
    tmp = 2147483647;
  } else if (_this__u8e3s4 < -2147483648) {
    tmp = -2147483648;
  } else {
    tmp = numberToInt(Math.round(_this__u8e3s4));
  }
  return tmp;
}
function StringBuilder_init_$Init$(capacity, $this) {
  StringBuilder_init_$Init$_0($this);
  return $this;
}
function StringBuilder_init_$Create$(capacity) {
  return StringBuilder_init_$Init$(capacity, objectCreate(protoOf(StringBuilder)));
}
function StringBuilder_init_$Init$_0($this) {
  StringBuilder.call($this, '');
  return $this;
}
function StringBuilder_init_$Create$_0() {
  return StringBuilder_init_$Init$_0(objectCreate(protoOf(StringBuilder)));
}
function StringBuilder(content) {
  this.string_1 = content;
}
protoOf(StringBuilder).get_length_g42xv3_k$ = function () {
  // Inline function 'kotlin.js.asDynamic' call
  return this.string_1.length;
};
protoOf(StringBuilder).get_kdzpvg_k$ = function (index) {
  // Inline function 'kotlin.text.getOrElse' call
  var this_0 = this.string_1;
  var tmp;
  if (0 <= index ? index <= (charSequenceLength(this_0) - 1 | 0) : false) {
    tmp = charSequenceGet(this_0, index);
  } else {
    throw IndexOutOfBoundsException_init_$Create$_0('index: ' + index + ', length: ' + this.get_length_g42xv3_k$() + '}');
  }
  return tmp;
};
protoOf(StringBuilder).subSequence_hm5hnj_k$ = function (startIndex, endIndex) {
  return substring(this.string_1, startIndex, endIndex);
};
protoOf(StringBuilder).append_58al37_k$ = function (value) {
  this.string_1 = this.string_1 + toString(value);
  return this;
};
protoOf(StringBuilder).append_jgojdo_k$ = function (value) {
  this.string_1 = this.string_1 + toString_0(value);
  return this;
};
protoOf(StringBuilder).append_t8pm91_k$ = function (value) {
  this.string_1 = this.string_1 + toString_0(value);
  return this;
};
protoOf(StringBuilder).append_22ad7x_k$ = function (value) {
  var tmp = this;
  var tmp_0 = this.string_1;
  tmp.string_1 = tmp_0 + (value == null ? 'null' : value);
  return this;
};
protoOf(StringBuilder).toString = function () {
  return this.string_1;
};
function uppercaseChar(_this__u8e3s4) {
  // Inline function 'kotlin.text.uppercase' call
  // Inline function 'kotlin.js.asDynamic' call
  // Inline function 'kotlin.js.unsafeCast' call
  var uppercase = toString(_this__u8e3s4).toUpperCase();
  return uppercase.length > 1 ? _this__u8e3s4 : charCodeAt(uppercase, 0);
}
function isDigit(_this__u8e3s4) {
  if (_Char___init__impl__6a9atx(48) <= _this__u8e3s4 ? _this__u8e3s4 <= _Char___init__impl__6a9atx(57) : false) {
    return true;
  }
  if (Char__compareTo_impl_ypi4mb(_this__u8e3s4, _Char___init__impl__6a9atx(128)) < 0) {
    return false;
  }
  return isDigitImpl(_this__u8e3s4);
}
function isWhitespace(_this__u8e3s4) {
  return isWhitespaceImpl(_this__u8e3s4);
}
function Regex_init_$Init$(pattern, $this) {
  Regex.call($this, pattern, emptySet());
  return $this;
}
function Regex_init_$Create$(pattern) {
  return Regex_init_$Init$(pattern, objectCreate(protoOf(Regex)));
}
function Companion_3() {
  Companion_instance_3 = this;
  this.patternEscape_1 = new RegExp('[\\\\^$*+?.()|[\\]{}]', 'g');
  this.replacementEscape_1 = new RegExp('[\\\\$]', 'g');
  this.nativeReplacementEscape_1 = new RegExp('\\$', 'g');
}
protoOf(Companion_3).escape_984trb_k$ = function (literal) {
  // Inline function 'kotlin.text.nativeReplace' call
  var pattern = this.patternEscape_1;
  // Inline function 'kotlin.js.asDynamic' call
  return literal.replace(pattern, '\\$&');
};
protoOf(Companion_3).nativeEscapeReplacement_5elzqg_k$ = function (literal) {
  // Inline function 'kotlin.text.nativeReplace' call
  var pattern = this.nativeReplacementEscape_1;
  // Inline function 'kotlin.js.asDynamic' call
  return literal.replace(pattern, '$$$$');
};
var Companion_instance_3;
function Companion_getInstance_3() {
  if (Companion_instance_3 == null)
    new Companion_3();
  return Companion_instance_3;
}
function Regex$findAll$lambda(this$0, $input, $startIndex) {
  return function () {
    return this$0.find_jq9i5o_k$($input, $startIndex);
  };
}
function Regex$findAll$lambda_0(match) {
  return match.next_20eer_k$();
}
function Regex(pattern, options) {
  Companion_getInstance_3();
  this.pattern_1 = pattern;
  this.options_1 = toSet(options);
  this.nativePattern_1 = new RegExp(pattern, toFlags(options, 'gu'));
  this.nativeStickyPattern_1 = null;
  this.nativeMatchesEntirePattern_1 = null;
}
protoOf(Regex).find_jq9i5o_k$ = function (input, startIndex) {
  if (startIndex < 0 || startIndex > charSequenceLength(input)) {
    throw IndexOutOfBoundsException_init_$Create$_0('Start index out of bounds: ' + startIndex + ', input length: ' + charSequenceLength(input));
  }
  return findNext(this.nativePattern_1, toString_1(input), startIndex, this.nativePattern_1);
};
protoOf(Regex).findAll_98v6rh_k$ = function (input, startIndex) {
  if (startIndex < 0 || startIndex > charSequenceLength(input)) {
    throw IndexOutOfBoundsException_init_$Create$_0('Start index out of bounds: ' + startIndex + ', input length: ' + charSequenceLength(input));
  }
  var tmp = Regex$findAll$lambda(this, input, startIndex);
  return generateSequence(tmp, Regex$findAll$lambda_0);
};
protoOf(Regex).findAll$default_xha0o9_k$ = function (input, startIndex, $super) {
  startIndex = startIndex === VOID ? 0 : startIndex;
  return $super === VOID ? this.findAll_98v6rh_k$(input, startIndex) : $super.findAll_98v6rh_k$.call(this, input, startIndex);
};
protoOf(Regex).toString = function () {
  return this.nativePattern_1.toString();
};
function toFlags(_this__u8e3s4, prepend) {
  return joinToString_0(_this__u8e3s4, '', prepend, VOID, VOID, VOID, toFlags$lambda);
}
function findNext(_this__u8e3s4, input, from, nextPattern) {
  _this__u8e3s4.lastIndex = from;
  var match = _this__u8e3s4.exec(input);
  if (match == null)
    return null;
  var range = numberRangeToNumber(match.index, _this__u8e3s4.lastIndex - 1 | 0);
  return new findNext$1(range, match, nextPattern, input);
}
function MatchGroup(value) {
  this.value_1 = value;
}
protoOf(MatchGroup).toString = function () {
  return 'MatchGroup(value=' + this.value_1 + ')';
};
protoOf(MatchGroup).hashCode = function () {
  return getStringHashCode(this.value_1);
};
protoOf(MatchGroup).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof MatchGroup))
    return false;
  if (!(this.value_1 === other.value_1))
    return false;
  return true;
};
function toFlags$lambda(it) {
  return it.value_1;
}
function findNext$o$groups$o$iterator$lambda(this$0) {
  return function (it) {
    return this$0.get_c1px32_k$(it);
  };
}
function advanceToNextCharacter($this, index) {
  if (index < get_lastIndex_3($this.$input_1)) {
    // Inline function 'kotlin.js.asDynamic' call
    // Inline function 'kotlin.js.unsafeCast' call
    var code1 = $this.$input_1.charCodeAt(index);
    if (55296 <= code1 ? code1 <= 56319 : false) {
      // Inline function 'kotlin.js.asDynamic' call
      // Inline function 'kotlin.js.unsafeCast' call
      var code2 = $this.$input_1.charCodeAt(index + 1 | 0);
      if (56320 <= code2 ? code2 <= 57343 : false) {
        return index + 2 | 0;
      }
    }
  }
  return index + 1 | 0;
}
function findNext$1$groups$1($match, this$0) {
  this.$match_1 = $match;
  this.this$0__1 = this$0;
  AbstractCollection.call(this);
}
protoOf(findNext$1$groups$1).get_size_woubt6_k$ = function () {
  return this.$match_1.length;
};
protoOf(findNext$1$groups$1).iterator_jk1svi_k$ = function () {
  var tmp = asSequence(get_indices(this));
  return map(tmp, findNext$o$groups$o$iterator$lambda(this)).iterator_jk1svi_k$();
};
protoOf(findNext$1$groups$1).get_c1px32_k$ = function (index) {
  // Inline function 'kotlin.js.get' call
  // Inline function 'kotlin.js.asDynamic' call
  var tmp0_safe_receiver = this.$match_1[index];
  var tmp;
  if (tmp0_safe_receiver == null) {
    tmp = null;
  } else {
    // Inline function 'kotlin.let' call
    tmp = new MatchGroup(tmp0_safe_receiver);
  }
  return tmp;
};
function findNext$1($range, $match, $nextPattern, $input) {
  this.$range_1 = $range;
  this.$match_1 = $match;
  this.$nextPattern_1 = $nextPattern;
  this.$input_1 = $input;
  this.range_1 = $range;
  var tmp = this;
  tmp.groups_1 = new findNext$1$groups$1($match, this);
  this.groupValues__1 = null;
}
protoOf(findNext$1).get_value_j01efc_k$ = function () {
  // Inline function 'kotlin.js.get' call
  // Inline function 'kotlin.js.asDynamic' call
  var tmp$ret$1 = this.$match_1[0];
  return ensureNotNull(tmp$ret$1);
};
protoOf(findNext$1).next_20eer_k$ = function () {
  return findNext(this.$nextPattern_1, this.$input_1, this.$range_1.isEmpty_y1axqb_k$() ? advanceToNextCharacter(this, this.$range_1.get_start_iypx6h_k$()) : this.$range_1.get_endInclusive_r07xpi_k$() + 1 | 0, this.$nextPattern_1);
};
var STRING_CASE_INSENSITIVE_ORDER;
function substring(_this__u8e3s4, startIndex, endIndex) {
  _init_properties_stringJs_kt__bg7zye();
  // Inline function 'kotlin.js.asDynamic' call
  return _this__u8e3s4.substring(startIndex, endIndex);
}
function compareTo_0(_this__u8e3s4, other, ignoreCase) {
  ignoreCase = ignoreCase === VOID ? false : ignoreCase;
  _init_properties_stringJs_kt__bg7zye();
  if (ignoreCase) {
    var n1 = _this__u8e3s4.length;
    var n2 = other.length;
    // Inline function 'kotlin.comparisons.minOf' call
    var min = Math.min(n1, n2);
    if (min === 0)
      return n1 - n2 | 0;
    var inductionVariable = 0;
    if (inductionVariable < min)
      do {
        var index = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        var thisChar = charCodeAt(_this__u8e3s4, index);
        var otherChar = charCodeAt(other, index);
        if (!(thisChar === otherChar)) {
          thisChar = uppercaseChar(thisChar);
          otherChar = uppercaseChar(otherChar);
          if (!(thisChar === otherChar)) {
            // Inline function 'kotlin.text.lowercaseChar' call
            // Inline function 'kotlin.text.lowercase' call
            var this_0 = thisChar;
            // Inline function 'kotlin.js.asDynamic' call
            // Inline function 'kotlin.js.unsafeCast' call
            var tmp$ret$3 = toString(this_0).toLowerCase();
            thisChar = charCodeAt(tmp$ret$3, 0);
            // Inline function 'kotlin.text.lowercaseChar' call
            // Inline function 'kotlin.text.lowercase' call
            var this_1 = otherChar;
            // Inline function 'kotlin.js.asDynamic' call
            // Inline function 'kotlin.js.unsafeCast' call
            var tmp$ret$7 = toString(this_1).toLowerCase();
            otherChar = charCodeAt(tmp$ret$7, 0);
            if (!(thisChar === otherChar)) {
              return Char__compareTo_impl_ypi4mb(thisChar, otherChar);
            }
          }
        }
      }
       while (inductionVariable < min);
    return n1 - n2 | 0;
  } else {
    return compareTo(_this__u8e3s4, other);
  }
}
function sam$kotlin_Comparator$0(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function STRING_CASE_INSENSITIVE_ORDER$lambda(a, b) {
  _init_properties_stringJs_kt__bg7zye();
  return compareTo_0(a, b, true);
}
var properties_initialized_stringJs_kt_nta8o4;
function _init_properties_stringJs_kt__bg7zye() {
  if (!properties_initialized_stringJs_kt_nta8o4) {
    properties_initialized_stringJs_kt_nta8o4 = true;
    var tmp = STRING_CASE_INSENSITIVE_ORDER$lambda;
    STRING_CASE_INSENSITIVE_ORDER = new sam$kotlin_Comparator$0(tmp);
  }
}
function replace(_this__u8e3s4, oldValue, newValue, ignoreCase) {
  ignoreCase = ignoreCase === VOID ? false : ignoreCase;
  var tmp2 = new RegExp(Companion_getInstance_3().escape_984trb_k$(oldValue), ignoreCase ? 'gui' : 'gu');
  // Inline function 'kotlin.text.nativeReplace' call
  var replacement = Companion_getInstance_3().nativeEscapeReplacement_5elzqg_k$(newValue);
  // Inline function 'kotlin.js.asDynamic' call
  return _this__u8e3s4.replace(tmp2, replacement);
}
function AbstractCollection$toString$lambda(this$0) {
  return function (it) {
    return it === this$0 ? '(this Collection)' : toString_0(it);
  };
}
function AbstractCollection() {
}
protoOf(AbstractCollection).contains_aljjnj_k$ = function (element) {
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.any' call
    var tmp;
    if (isInterface(this, Collection)) {
      tmp = this.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = false;
      break $l$block_0;
    }
    var _iterator__ex2g4s = this.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element_0 = _iterator__ex2g4s.next_20eer_k$();
      if (equals(element_0, element)) {
        tmp$ret$0 = true;
        break $l$block_0;
      }
    }
    tmp$ret$0 = false;
  }
  return tmp$ret$0;
};
protoOf(AbstractCollection).containsAll_bwkf3g_k$ = function (elements) {
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp;
    if (isInterface(elements, Collection)) {
      tmp = elements.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (!this.contains_aljjnj_k$(element)) {
        tmp$ret$0 = false;
        break $l$block_0;
      }
    }
    tmp$ret$0 = true;
  }
  return tmp$ret$0;
};
protoOf(AbstractCollection).isEmpty_y1axqb_k$ = function () {
  return this.get_size_woubt6_k$() === 0;
};
protoOf(AbstractCollection).toString = function () {
  return joinToString_0(this, ', ', '[', ']', VOID, VOID, AbstractCollection$toString$lambda(this));
};
protoOf(AbstractCollection).toArray = function () {
  return collectionToArray(this);
};
function tryToComputeNext($this) {
  $this.state_1 = 3;
  $this.computeNext_o8do8q_k$();
  return $this.state_1 === 1;
}
function AbstractIterator() {
  this.state_1 = 0;
  this.nextValue_1 = null;
}
protoOf(AbstractIterator).hasNext_bitz1p_k$ = function () {
  var tmp;
  switch (this.state_1) {
    case 2:
      tmp = false;
      break;
    case 1:
      tmp = true;
      break;
    case 0:
      tmp = tryToComputeNext(this);
      break;
    default:
      throw IllegalArgumentException_init_$Create$_0('hasNext called when the iterator is in the FAILED state.');
  }
  return tmp;
};
protoOf(AbstractIterator).next_20eer_k$ = function () {
  if (this.state_1 === 1) {
    this.state_1 = 0;
    var tmp = this.nextValue_1;
    return (tmp == null ? true : !(tmp == null)) ? tmp : THROW_CCE();
  }
  if (this.state_1 === 2 || !tryToComputeNext(this)) {
    throw NoSuchElementException_init_$Create$();
  }
  this.state_1 = 0;
  var tmp_0 = this.nextValue_1;
  return (tmp_0 == null ? true : !(tmp_0 == null)) ? tmp_0 : THROW_CCE();
};
protoOf(AbstractIterator).setNext_vbbbu2_k$ = function (value) {
  this.nextValue_1 = value;
  this.state_1 = 1;
};
protoOf(AbstractIterator).done_wskjm6_k$ = function () {
  this.state_1 = 2;
};
function Companion_4() {
  this.maxArraySize_1 = 2147483639;
}
protoOf(Companion_4).checkElementIndex_s0yg86_k$ = function (index, size) {
  if (index < 0 || index >= size) {
    throw IndexOutOfBoundsException_init_$Create$_0('index: ' + index + ', size: ' + size);
  }
};
protoOf(Companion_4).checkPositionIndex_w4k0on_k$ = function (index, size) {
  if (index < 0 || index > size) {
    throw IndexOutOfBoundsException_init_$Create$_0('index: ' + index + ', size: ' + size);
  }
};
protoOf(Companion_4).checkRangeIndexes_mmy49x_k$ = function (fromIndex, toIndex, size) {
  if (fromIndex < 0 || toIndex > size) {
    throw IndexOutOfBoundsException_init_$Create$_0('fromIndex: ' + fromIndex + ', toIndex: ' + toIndex + ', size: ' + size);
  }
  if (fromIndex > toIndex) {
    throw IllegalArgumentException_init_$Create$_0('fromIndex: ' + fromIndex + ' > toIndex: ' + toIndex);
  }
};
protoOf(Companion_4).newCapacity_k5ozfy_k$ = function (oldCapacity, minCapacity) {
  var newCapacity = oldCapacity + (oldCapacity >> 1) | 0;
  if ((newCapacity - minCapacity | 0) < 0)
    newCapacity = minCapacity;
  if ((newCapacity - 2147483639 | 0) > 0)
    newCapacity = minCapacity > 2147483639 ? 2147483647 : 2147483639;
  return newCapacity;
};
protoOf(Companion_4).orderedHashCode_srkix_k$ = function (c) {
  var hashCode = 1;
  var _iterator__ex2g4s = c.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var e = _iterator__ex2g4s.next_20eer_k$();
    var tmp = imul_0(31, hashCode);
    var tmp1_elvis_lhs = e == null ? null : hashCode_0(e);
    hashCode = tmp + (tmp1_elvis_lhs == null ? 0 : tmp1_elvis_lhs) | 0;
  }
  return hashCode;
};
protoOf(Companion_4).orderedEquals_jt170c_k$ = function (c, other) {
  if (!(c.get_size_woubt6_k$() === other.get_size_woubt6_k$()))
    return false;
  var otherIterator = other.iterator_jk1svi_k$();
  var _iterator__ex2g4s = c.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var elem = _iterator__ex2g4s.next_20eer_k$();
    var elemOther = otherIterator.next_20eer_k$();
    if (!equals(elem, elemOther)) {
      return false;
    }
  }
  return true;
};
var Companion_instance_4;
function Companion_getInstance_4() {
  return Companion_instance_4;
}
function toString_2($this, entry) {
  return toString_3($this, entry.get_key_18j28a_k$()) + '=' + toString_3($this, entry.get_value_j01efc_k$());
}
function toString_3($this, o) {
  return o === $this ? '(this Map)' : toString_0(o);
}
function implFindEntry($this, key) {
  var tmp0 = $this.get_entries_p20ztl_k$();
  var tmp$ret$1;
  $l$block: {
    // Inline function 'kotlin.collections.firstOrNull' call
    var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (equals(element.get_key_18j28a_k$(), key)) {
        tmp$ret$1 = element;
        break $l$block;
      }
    }
    tmp$ret$1 = null;
  }
  return tmp$ret$1;
}
function Companion_5() {
}
var Companion_instance_5;
function Companion_getInstance_5() {
  return Companion_instance_5;
}
function AbstractMap$toString$lambda(this$0) {
  return function (it) {
    return toString_2(this$0, it);
  };
}
function AbstractMap() {
  this._keys_1 = null;
  this._values_1 = null;
}
protoOf(AbstractMap).containsKey_aw81wo_k$ = function (key) {
  return !(implFindEntry(this, key) == null);
};
protoOf(AbstractMap).containsEntry_50dpfo_k$ = function (entry) {
  if (!(!(entry == null) ? isInterface(entry, Entry) : false))
    return false;
  var key = entry.get_key_18j28a_k$();
  var value = entry.get_value_j01efc_k$();
  // Inline function 'kotlin.collections.get' call
  var ourValue = (isInterface(this, KtMap) ? this : THROW_CCE()).get_wei43m_k$(key);
  if (!equals(value, ourValue)) {
    return false;
  }
  var tmp;
  if (ourValue == null) {
    // Inline function 'kotlin.collections.containsKey' call
    tmp = !(isInterface(this, KtMap) ? this : THROW_CCE()).containsKey_aw81wo_k$(key);
  } else {
    tmp = false;
  }
  if (tmp) {
    return false;
  }
  return true;
};
protoOf(AbstractMap).equals = function (other) {
  if (other === this)
    return true;
  if (!(!(other == null) ? isInterface(other, KtMap) : false))
    return false;
  if (!(this.get_size_woubt6_k$() === other.get_size_woubt6_k$()))
    return false;
  var tmp0 = other.get_entries_p20ztl_k$();
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp;
    if (isInterface(tmp0, Collection)) {
      tmp = tmp0.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (!this.containsEntry_50dpfo_k$(element)) {
        tmp$ret$0 = false;
        break $l$block_0;
      }
    }
    tmp$ret$0 = true;
  }
  return tmp$ret$0;
};
protoOf(AbstractMap).get_wei43m_k$ = function (key) {
  var tmp0_safe_receiver = implFindEntry(this, key);
  return tmp0_safe_receiver == null ? null : tmp0_safe_receiver.get_value_j01efc_k$();
};
protoOf(AbstractMap).hashCode = function () {
  return hashCode_0(this.get_entries_p20ztl_k$());
};
protoOf(AbstractMap).get_size_woubt6_k$ = function () {
  return this.get_entries_p20ztl_k$().get_size_woubt6_k$();
};
protoOf(AbstractMap).toString = function () {
  var tmp = this.get_entries_p20ztl_k$();
  return joinToString_0(tmp, ', ', '{', '}', VOID, VOID, AbstractMap$toString$lambda(this));
};
function Companion_6() {
}
protoOf(Companion_6).unorderedHashCode_8c2ypq_k$ = function (c) {
  var hashCode = 0;
  var _iterator__ex2g4s = c.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var tmp = hashCode;
    var tmp1_elvis_lhs = element == null ? null : hashCode_0(element);
    hashCode = tmp + (tmp1_elvis_lhs == null ? 0 : tmp1_elvis_lhs) | 0;
  }
  return hashCode;
};
protoOf(Companion_6).setEquals_mjzluv_k$ = function (c, other) {
  if (!(c.get_size_woubt6_k$() === other.get_size_woubt6_k$()))
    return false;
  return c.containsAll_bwkf3g_k$(other);
};
var Companion_instance_6;
function Companion_getInstance_6() {
  return Companion_instance_6;
}
function collectionToArrayCommonImpl(collection) {
  if (collection.isEmpty_y1axqb_k$()) {
    // Inline function 'kotlin.emptyArray' call
    return [];
  }
  // Inline function 'kotlin.arrayOfNulls' call
  var size = collection.get_size_woubt6_k$();
  var destination = Array(size);
  var iterator = collection.iterator_jk1svi_k$();
  var index = 0;
  while (iterator.hasNext_bitz1p_k$()) {
    var _unary__edvuaz = index;
    index = _unary__edvuaz + 1 | 0;
    destination[_unary__edvuaz] = iterator.next_20eer_k$();
  }
  return destination;
}
function listOf_0(elements) {
  return elements.length > 0 ? asList(elements) : emptyList();
}
function get_indices(_this__u8e3s4) {
  return numberRangeToNumber(0, _this__u8e3s4.get_size_woubt6_k$() - 1 | 0);
}
function get_lastIndex_2(_this__u8e3s4) {
  return _this__u8e3s4.get_size_woubt6_k$() - 1 | 0;
}
function emptyList() {
  return EmptyList_getInstance();
}
function mutableListOf(elements) {
  var tmp;
  if (elements.length === 0) {
    tmp = ArrayList_init_$Create$();
  } else {
    // Inline function 'kotlin.collections.asArrayList' call
    // Inline function 'kotlin.js.unsafeCast' call
    // Inline function 'kotlin.js.asDynamic' call
    tmp = new ArrayList(elements);
  }
  return tmp;
}
function EmptyList() {
  EmptyList_instance = this;
  this.serialVersionUID_1 = new Long(-1478467534, -1720727600);
}
protoOf(EmptyList).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, KtList) : false) {
    tmp = other.isEmpty_y1axqb_k$();
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(EmptyList).hashCode = function () {
  return 1;
};
protoOf(EmptyList).toString = function () {
  return '[]';
};
protoOf(EmptyList).get_size_woubt6_k$ = function () {
  return 0;
};
protoOf(EmptyList).isEmpty_y1axqb_k$ = function () {
  return true;
};
protoOf(EmptyList).contains_a7ux40_k$ = function (element) {
  return false;
};
protoOf(EmptyList).contains_aljjnj_k$ = function (element) {
  if (!false)
    return false;
  var tmp;
  if (false) {
    tmp = element;
  } else {
    tmp = THROW_CCE();
  }
  return this.contains_a7ux40_k$(tmp);
};
protoOf(EmptyList).get_c1px32_k$ = function (index) {
  throw IndexOutOfBoundsException_init_$Create$_0("Empty list doesn't contain element at index " + index + '.');
};
protoOf(EmptyList).iterator_jk1svi_k$ = function () {
  return EmptyIterator_instance;
};
protoOf(EmptyList).listIterator_70e65o_k$ = function (index) {
  if (!(index === 0))
    throw IndexOutOfBoundsException_init_$Create$_0('Index: ' + index);
  return EmptyIterator_instance;
};
var EmptyList_instance;
function EmptyList_getInstance() {
  if (EmptyList_instance == null)
    new EmptyList();
  return EmptyList_instance;
}
function EmptyIterator() {
}
protoOf(EmptyIterator).hasNext_bitz1p_k$ = function () {
  return false;
};
protoOf(EmptyIterator).next_20eer_k$ = function () {
  throw NoSuchElementException_init_$Create$();
};
var EmptyIterator_instance;
function EmptyIterator_getInstance() {
  return EmptyIterator_instance;
}
function optimizeReadOnlyList(_this__u8e3s4) {
  switch (_this__u8e3s4.get_size_woubt6_k$()) {
    case 0:
      return emptyList();
    case 1:
      return listOf(_this__u8e3s4.get_c1px32_k$(0));
    default:
      return _this__u8e3s4;
  }
}
function throwCountOverflow() {
  throw ArithmeticException_init_$Create$_0('Count overflow has happened.');
}
function throwIndexOverflow() {
  throw ArithmeticException_init_$Create$_0('Index overflow has happened.');
}
function collectionSizeOrDefault(_this__u8e3s4, default_0) {
  var tmp;
  if (isInterface(_this__u8e3s4, Collection)) {
    tmp = _this__u8e3s4.get_size_woubt6_k$();
  } else {
    tmp = default_0;
  }
  return tmp;
}
function addAll(_this__u8e3s4, elements) {
  if (isInterface(elements, Collection))
    return _this__u8e3s4.addAll_h3ej1q_k$(elements);
  else {
    var result = false;
    var _iterator__ex2g4s = elements.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var item = _iterator__ex2g4s.next_20eer_k$();
      if (_this__u8e3s4.add_utx5q5_k$(item))
        result = true;
    }
    return result;
  }
}
function removeAll(_this__u8e3s4, predicate) {
  return filterInPlace(_this__u8e3s4, predicate, true);
}
function filterInPlace(_this__u8e3s4, predicate, predicateResultToRemove) {
  if (!isInterface(_this__u8e3s4, RandomAccess)) {
    return filterInPlace_0(isInterface(_this__u8e3s4, MutableIterable) ? _this__u8e3s4 : THROW_CCE(), predicate, predicateResultToRemove);
  }
  var writeIndex = 0;
  var inductionVariable = 0;
  var last = get_lastIndex_2(_this__u8e3s4);
  if (inductionVariable <= last)
    $l$loop: do {
      var readIndex = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var element = _this__u8e3s4.get_c1px32_k$(readIndex);
      if (predicate(element) === predicateResultToRemove)
        continue $l$loop;
      if (!(writeIndex === readIndex)) {
        _this__u8e3s4.set_82063s_k$(writeIndex, element);
      }
      writeIndex = writeIndex + 1 | 0;
    }
     while (!(readIndex === last));
  if (writeIndex < _this__u8e3s4.get_size_woubt6_k$()) {
    var inductionVariable_0 = get_lastIndex_2(_this__u8e3s4);
    var last_0 = writeIndex;
    if (last_0 <= inductionVariable_0)
      do {
        var removeIndex = inductionVariable_0;
        inductionVariable_0 = inductionVariable_0 + -1 | 0;
        _this__u8e3s4.removeAt_6niowx_k$(removeIndex);
      }
       while (!(removeIndex === last_0));
    return true;
  } else {
    return false;
  }
}
function filterInPlace_0(_this__u8e3s4, predicate, predicateResultToRemove) {
  var result = false;
  // Inline function 'kotlin.with' call
  var $this$with = _this__u8e3s4.iterator_jk1svi_k$();
  while ($this$with.hasNext_bitz1p_k$())
    if (predicate($this$with.next_20eer_k$()) === predicateResultToRemove) {
      $this$with.remove_ldkf9o_k$();
      result = true;
    }
  return result;
}
function IntIterator() {
}
protoOf(IntIterator).next_20eer_k$ = function () {
  return this.nextInt_ujorgc_k$();
};
function sequence(block) {
  // Inline function 'kotlin.sequences.Sequence' call
  return new sequence$$inlined$Sequence$1(block);
}
function SequenceScope() {
}
function iterator(block) {
  var iterator = new SequenceBuilderIterator();
  iterator.nextStep_1 = createCoroutineUnintercepted(block, iterator, iterator);
  return iterator;
}
function nextNotReady($this) {
  if (!$this.hasNext_bitz1p_k$())
    throw NoSuchElementException_init_$Create$();
  else
    return $this.next_20eer_k$();
}
function exceptionalState($this) {
  switch ($this.state_1) {
    case 4:
      return NoSuchElementException_init_$Create$();
    case 5:
      return IllegalStateException_init_$Create$_0('Iterator has failed.');
    default:
      return IllegalStateException_init_$Create$_0('Unexpected state of the iterator: ' + $this.state_1);
  }
}
function SequenceBuilderIterator() {
  SequenceScope.call(this);
  this.state_1 = 0;
  this.nextValue_1 = null;
  this.nextIterator_1 = null;
  this.nextStep_1 = null;
}
protoOf(SequenceBuilderIterator).hasNext_bitz1p_k$ = function () {
  while (true) {
    switch (this.state_1) {
      case 0:
        break;
      case 1:
        if (ensureNotNull(this.nextIterator_1).hasNext_bitz1p_k$()) {
          this.state_1 = 2;
          return true;
        } else {
          this.nextIterator_1 = null;
        }

        break;
      case 4:
        return false;
      case 3:
      case 2:
        return true;
      default:
        throw exceptionalState(this);
    }
    this.state_1 = 5;
    var step = ensureNotNull(this.nextStep_1);
    this.nextStep_1 = null;
    // Inline function 'kotlin.coroutines.resume' call
    // Inline function 'kotlin.Companion.success' call
    var tmp$ret$0 = _Result___init__impl__xyqfz8(Unit_instance);
    step.resumeWith_dtxwbr_k$(tmp$ret$0);
  }
};
protoOf(SequenceBuilderIterator).next_20eer_k$ = function () {
  switch (this.state_1) {
    case 0:
    case 1:
      return nextNotReady(this);
    case 2:
      this.state_1 = 1;
      return ensureNotNull(this.nextIterator_1).next_20eer_k$();
    case 3:
      this.state_1 = 0;
      var tmp = this.nextValue_1;
      var result = (tmp == null ? true : !(tmp == null)) ? tmp : THROW_CCE();
      this.nextValue_1 = null;
      return result;
    default:
      throw exceptionalState(this);
  }
};
protoOf(SequenceBuilderIterator).yield_3xhcex_k$ = function (value, $completion) {
  this.nextValue_1 = value;
  this.state_1 = 3;
  this.nextStep_1 = $completion;
  return get_COROUTINE_SUSPENDED();
};
protoOf(SequenceBuilderIterator).resumeWith_n4kc79_k$ = function (result) {
  // Inline function 'kotlin.getOrThrow' call
  throwOnFailure(result);
  var tmp = _Result___get_value__impl__bjfvqg(result);
  if (!(tmp == null ? true : !(tmp == null)))
    THROW_CCE();
  this.state_1 = 4;
};
protoOf(SequenceBuilderIterator).resumeWith_dtxwbr_k$ = function (result) {
  return this.resumeWith_n4kc79_k$(result);
};
protoOf(SequenceBuilderIterator).get_context_h02k06_k$ = function () {
  return EmptyCoroutineContext_getInstance();
};
function sequence$$inlined$Sequence$1($block) {
  this.$block_1 = $block;
}
protoOf(sequence$$inlined$Sequence$1).iterator_jk1svi_k$ = function () {
  return iterator(this.$block_1);
};
function generateSequence(seedFunction, nextFunction) {
  return new GeneratorSequence(seedFunction, nextFunction);
}
function TransformingSequence$iterator$1(this$0) {
  this.this$0__1 = this$0;
  this.iterator_1 = this$0.sequence_1.iterator_jk1svi_k$();
}
protoOf(TransformingSequence$iterator$1).next_20eer_k$ = function () {
  return this.this$0__1.transformer_1(this.iterator_1.next_20eer_k$());
};
protoOf(TransformingSequence$iterator$1).hasNext_bitz1p_k$ = function () {
  return this.iterator_1.hasNext_bitz1p_k$();
};
function TransformingSequence(sequence, transformer) {
  this.sequence_1 = sequence;
  this.transformer_1 = transformer;
}
protoOf(TransformingSequence).iterator_jk1svi_k$ = function () {
  return new TransformingSequence$iterator$1(this);
};
function DistinctSequence(source, keySelector) {
  this.source_1 = source;
  this.keySelector_1 = keySelector;
}
protoOf(DistinctSequence).iterator_jk1svi_k$ = function () {
  return new DistinctIterator(this.source_1.iterator_jk1svi_k$(), this.keySelector_1);
};
function calcNext($this) {
  $this.nextItem_1 = $this.nextState_1 === -2 ? $this.this$0__1.getInitialValue_1() : $this.this$0__1.getNextValue_1(ensureNotNull($this.nextItem_1));
  $this.nextState_1 = $this.nextItem_1 == null ? 0 : 1;
}
function GeneratorSequence$iterator$1(this$0) {
  this.this$0__1 = this$0;
  this.nextItem_1 = null;
  this.nextState_1 = -2;
}
protoOf(GeneratorSequence$iterator$1).next_20eer_k$ = function () {
  if (this.nextState_1 < 0) {
    calcNext(this);
  }
  if (this.nextState_1 === 0)
    throw NoSuchElementException_init_$Create$();
  var tmp = this.nextItem_1;
  var result = !(tmp == null) ? tmp : THROW_CCE();
  this.nextState_1 = -1;
  return result;
};
protoOf(GeneratorSequence$iterator$1).hasNext_bitz1p_k$ = function () {
  if (this.nextState_1 < 0) {
    calcNext(this);
  }
  return this.nextState_1 === 1;
};
function GeneratorSequence(getInitialValue, getNextValue) {
  this.getInitialValue_1 = getInitialValue;
  this.getNextValue_1 = getNextValue;
}
protoOf(GeneratorSequence).iterator_jk1svi_k$ = function () {
  return new GeneratorSequence$iterator$1(this);
};
function DistinctIterator(source, keySelector) {
  AbstractIterator.call(this);
  this.source_1 = source;
  this.keySelector_1 = keySelector;
  this.observed_1 = HashSet_init_$Create$();
}
protoOf(DistinctIterator).computeNext_o8do8q_k$ = function () {
  while (this.source_1.hasNext_bitz1p_k$()) {
    var next = this.source_1.next_20eer_k$();
    var key = this.keySelector_1(next);
    if (this.observed_1.add_utx5q5_k$(key)) {
      this.setNext_vbbbu2_k$(next);
      return Unit_instance;
    }
  }
  this.done_wskjm6_k$();
};
function emptySet() {
  return EmptySet_getInstance();
}
function hashSetOf(elements) {
  return toCollection(elements, HashSet_init_$Create$_0(mapCapacity(elements.length)));
}
function optimizeReadOnlySet(_this__u8e3s4) {
  switch (_this__u8e3s4.get_size_woubt6_k$()) {
    case 0:
      return emptySet();
    case 1:
      return setOf(_this__u8e3s4.iterator_jk1svi_k$().next_20eer_k$());
    default:
      return _this__u8e3s4;
  }
}
function EmptySet() {
  EmptySet_instance = this;
  this.serialVersionUID_1 = new Long(1993859828, 793161749);
}
protoOf(EmptySet).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, KtSet) : false) {
    tmp = other.isEmpty_y1axqb_k$();
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(EmptySet).hashCode = function () {
  return 0;
};
protoOf(EmptySet).toString = function () {
  return '[]';
};
protoOf(EmptySet).get_size_woubt6_k$ = function () {
  return 0;
};
protoOf(EmptySet).isEmpty_y1axqb_k$ = function () {
  return true;
};
protoOf(EmptySet).contains_a7ux40_k$ = function (element) {
  return false;
};
protoOf(EmptySet).contains_aljjnj_k$ = function (element) {
  if (!false)
    return false;
  var tmp;
  if (false) {
    tmp = element;
  } else {
    tmp = THROW_CCE();
  }
  return this.contains_a7ux40_k$(tmp);
};
protoOf(EmptySet).containsAll_4yme17_k$ = function (elements) {
  return elements.isEmpty_y1axqb_k$();
};
protoOf(EmptySet).containsAll_bwkf3g_k$ = function (elements) {
  return this.containsAll_4yme17_k$(elements);
};
protoOf(EmptySet).iterator_jk1svi_k$ = function () {
  return EmptyIterator_instance;
};
var EmptySet_instance;
function EmptySet_getInstance() {
  if (EmptySet_instance == null)
    new EmptySet();
  return EmptySet_instance;
}
function compareValues(a, b) {
  if (a === b)
    return 0;
  if (a == null)
    return -1;
  if (b == null)
    return 1;
  return compareTo((!(a == null) ? isComparable(a) : false) ? a : THROW_CCE(), b);
}
function naturalOrder() {
  var tmp = NaturalOrderComparator_instance;
  return isInterface(tmp, Comparator) ? tmp : THROW_CCE();
}
function NaturalOrderComparator() {
}
protoOf(NaturalOrderComparator).compare_ftmrut_k$ = function (a, b) {
  return compareTo(a, b);
};
protoOf(NaturalOrderComparator).compare = function (a, b) {
  var tmp = (!(a == null) ? isComparable(a) : false) ? a : THROW_CCE();
  return this.compare_ftmrut_k$(tmp, (!(b == null) ? isComparable(b) : false) ? b : THROW_CCE());
};
var NaturalOrderComparator_instance;
function NaturalOrderComparator_getInstance() {
  return NaturalOrderComparator_instance;
}
function Continuation() {
}
function Key() {
}
var Key_instance;
function Key_getInstance() {
  return Key_instance;
}
function ContinuationInterceptor() {
}
function EmptyCoroutineContext() {
  EmptyCoroutineContext_instance = this;
  this.serialVersionUID_1 = new Long(0, 0);
}
protoOf(EmptyCoroutineContext).get_y2st91_k$ = function (key) {
  return null;
};
protoOf(EmptyCoroutineContext).hashCode = function () {
  return 0;
};
protoOf(EmptyCoroutineContext).toString = function () {
  return 'EmptyCoroutineContext';
};
var EmptyCoroutineContext_instance;
function EmptyCoroutineContext_getInstance() {
  if (EmptyCoroutineContext_instance == null)
    new EmptyCoroutineContext();
  return EmptyCoroutineContext_instance;
}
function get_COROUTINE_SUSPENDED() {
  return CoroutineSingletons_COROUTINE_SUSPENDED_getInstance();
}
var CoroutineSingletons_COROUTINE_SUSPENDED_instance;
var CoroutineSingletons_UNDECIDED_instance;
var CoroutineSingletons_RESUMED_instance;
var CoroutineSingletons_entriesInitialized;
function CoroutineSingletons_initEntries() {
  if (CoroutineSingletons_entriesInitialized)
    return Unit_instance;
  CoroutineSingletons_entriesInitialized = true;
  CoroutineSingletons_COROUTINE_SUSPENDED_instance = new CoroutineSingletons('COROUTINE_SUSPENDED', 0);
  CoroutineSingletons_UNDECIDED_instance = new CoroutineSingletons('UNDECIDED', 1);
  CoroutineSingletons_RESUMED_instance = new CoroutineSingletons('RESUMED', 2);
}
function CoroutineSingletons(name, ordinal) {
  Enum.call(this, name, ordinal);
}
function CoroutineSingletons_COROUTINE_SUSPENDED_getInstance() {
  CoroutineSingletons_initEntries();
  return CoroutineSingletons_COROUTINE_SUSPENDED_instance;
}
function getProgressionLastElement(start, end, step) {
  var tmp;
  if (step > 0) {
    tmp = start >= end ? end : end - differenceModulo(end, start, step) | 0;
  } else if (step < 0) {
    tmp = start <= end ? end : end + differenceModulo(start, end, -step | 0) | 0;
  } else {
    throw IllegalArgumentException_init_$Create$_0('Step is zero.');
  }
  return tmp;
}
function differenceModulo(a, b, c) {
  return mod(mod(a, c) - mod(b, c) | 0, c);
}
function mod(a, b) {
  var mod = a % b | 0;
  return mod >= 0 ? mod : mod + b | 0;
}
function Companion_7() {
  Companion_instance_7 = this;
  this.EMPTY_1 = new IntRange(1, 0);
}
var Companion_instance_7;
function Companion_getInstance_7() {
  if (Companion_instance_7 == null)
    new Companion_7();
  return Companion_instance_7;
}
function IntRange(start, endInclusive) {
  Companion_getInstance_7();
  IntProgression.call(this, start, endInclusive, 1);
}
protoOf(IntRange).get_start_iypx6h_k$ = function () {
  return this.first_1;
};
protoOf(IntRange).get_endInclusive_r07xpi_k$ = function () {
  return this.last_1;
};
protoOf(IntRange).isEmpty_y1axqb_k$ = function () {
  return this.first_1 > this.last_1;
};
protoOf(IntRange).equals = function (other) {
  var tmp;
  if (other instanceof IntRange) {
    tmp = this.isEmpty_y1axqb_k$() && other.isEmpty_y1axqb_k$() || (this.first_1 === other.first_1 && this.last_1 === other.last_1);
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(IntRange).hashCode = function () {
  return this.isEmpty_y1axqb_k$() ? -1 : imul_0(31, this.first_1) + this.last_1 | 0;
};
protoOf(IntRange).toString = function () {
  return '' + this.first_1 + '..' + this.last_1;
};
function IntProgressionIterator(first, last, step) {
  IntIterator.call(this);
  this.step_1 = step;
  this.finalElement_1 = last;
  this.hasNext_1 = this.step_1 > 0 ? first <= last : first >= last;
  this.next_1 = this.hasNext_1 ? first : this.finalElement_1;
}
protoOf(IntProgressionIterator).hasNext_bitz1p_k$ = function () {
  return this.hasNext_1;
};
protoOf(IntProgressionIterator).nextInt_ujorgc_k$ = function () {
  var value = this.next_1;
  if (value === this.finalElement_1) {
    if (!this.hasNext_1)
      throw NoSuchElementException_init_$Create$();
    this.hasNext_1 = false;
  } else {
    this.next_1 = this.next_1 + this.step_1 | 0;
  }
  return value;
};
function Companion_8() {
}
protoOf(Companion_8).fromClosedRange_y6bqsv_k$ = function (rangeStart, rangeEnd, step) {
  return new IntProgression(rangeStart, rangeEnd, step);
};
var Companion_instance_8;
function Companion_getInstance_8() {
  return Companion_instance_8;
}
function IntProgression(start, endInclusive, step) {
  if (step === 0)
    throw IllegalArgumentException_init_$Create$_0('Step must be non-zero.');
  if (step === -2147483648)
    throw IllegalArgumentException_init_$Create$_0('Step must be greater than Int.MIN_VALUE to avoid overflow on negation.');
  this.first_1 = start;
  this.last_1 = getProgressionLastElement(start, endInclusive, step);
  this.step_1 = step;
}
protoOf(IntProgression).iterator_jk1svi_k$ = function () {
  return new IntProgressionIterator(this.first_1, this.last_1, this.step_1);
};
protoOf(IntProgression).isEmpty_y1axqb_k$ = function () {
  return this.step_1 > 0 ? this.first_1 > this.last_1 : this.first_1 < this.last_1;
};
protoOf(IntProgression).equals = function (other) {
  var tmp;
  if (other instanceof IntProgression) {
    tmp = this.isEmpty_y1axqb_k$() && other.isEmpty_y1axqb_k$() || (this.first_1 === other.first_1 && this.last_1 === other.last_1 && this.step_1 === other.step_1);
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(IntProgression).hashCode = function () {
  return this.isEmpty_y1axqb_k$() ? -1 : imul_0(31, imul_0(31, this.first_1) + this.last_1 | 0) + this.step_1 | 0;
};
protoOf(IntProgression).toString = function () {
  return this.step_1 > 0 ? '' + this.first_1 + '..' + this.last_1 + ' step ' + this.step_1 : '' + this.first_1 + ' downTo ' + this.last_1 + ' step ' + (-this.step_1 | 0);
};
function checkStepIsPositive(isPositive, step) {
  if (!isPositive)
    throw IllegalArgumentException_init_$Create$_0('Step must be positive, was: ' + toString_1(step) + '.');
}
function appendElement(_this__u8e3s4, element, transform) {
  if (!(transform == null))
    _this__u8e3s4.append_jgojdo_k$(transform(element));
  else {
    if (element == null ? true : isCharSequence(element))
      _this__u8e3s4.append_jgojdo_k$(element);
    else {
      if (element instanceof Char)
        _this__u8e3s4.append_58al37_k$(element.value_1);
      else {
        _this__u8e3s4.append_jgojdo_k$(toString_1(element));
      }
    }
  }
}
function trimStart(_this__u8e3s4, chars) {
  // Inline function 'kotlin.text.trimStart' call
  var tmp0 = isCharSequence(_this__u8e3s4) ? _this__u8e3s4 : THROW_CCE();
  var tmp$ret$1;
  $l$block: {
    // Inline function 'kotlin.text.trimStart' call
    var inductionVariable = 0;
    var last = charSequenceLength(tmp0) - 1 | 0;
    if (inductionVariable <= last)
      do {
        var index = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        var it = charSequenceGet(tmp0, index);
        if (!contains(chars, it)) {
          tmp$ret$1 = charSequenceSubSequence(tmp0, index, charSequenceLength(tmp0));
          break $l$block;
        }
      }
       while (inductionVariable <= last);
    tmp$ret$1 = '';
  }
  return toString_1(tmp$ret$1);
}
function get_lastIndex_3(_this__u8e3s4) {
  return charSequenceLength(_this__u8e3s4) - 1 | 0;
}
function isBlank(_this__u8e3s4) {
  var tmp$ret$1;
  $l$block: {
    // Inline function 'kotlin.text.all' call
    var inductionVariable = 0;
    while (inductionVariable < charSequenceLength(_this__u8e3s4)) {
      var element = charSequenceGet(_this__u8e3s4, inductionVariable);
      inductionVariable = inductionVariable + 1 | 0;
      if (!isWhitespace(element)) {
        tmp$ret$1 = false;
        break $l$block;
      }
    }
    tmp$ret$1 = true;
  }
  return tmp$ret$1;
}
function _Result___init__impl__xyqfz8(value) {
  return value;
}
function _Result___get_value__impl__bjfvqg($this) {
  return $this;
}
function _Result___get_isFailure__impl__jpiriv($this) {
  var tmp = _Result___get_value__impl__bjfvqg($this);
  return tmp instanceof Failure;
}
function Result__exceptionOrNull_impl_p6xea9($this) {
  var tmp;
  if (_Result___get_value__impl__bjfvqg($this) instanceof Failure) {
    tmp = _Result___get_value__impl__bjfvqg($this).exception_1;
  } else {
    tmp = null;
  }
  return tmp;
}
function Companion_9() {
}
var Companion_instance_9;
function Companion_getInstance_9() {
  return Companion_instance_9;
}
function Failure(exception) {
  this.exception_1 = exception;
}
protoOf(Failure).equals = function (other) {
  var tmp;
  if (other instanceof Failure) {
    tmp = equals(this.exception_1, other.exception_1);
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(Failure).hashCode = function () {
  return hashCode_0(this.exception_1);
};
protoOf(Failure).toString = function () {
  return 'Failure(' + this.exception_1.toString() + ')';
};
function createFailure(exception) {
  return new Failure(exception);
}
function throwOnFailure(_this__u8e3s4) {
  var tmp = _Result___get_value__impl__bjfvqg(_this__u8e3s4);
  if (tmp instanceof Failure)
    throw _Result___get_value__impl__bjfvqg(_this__u8e3s4).exception_1;
}
function NotImplementedError(message) {
  message = message === VOID ? 'An operation is not implemented.' : message;
  Error_init_$Init$_0(message, this);
  captureStack(this, NotImplementedError);
}
function Pair(first, second) {
  this.first_1 = first;
  this.second_1 = second;
}
protoOf(Pair).toString = function () {
  return '(' + toString_0(this.first_1) + ', ' + toString_0(this.second_1) + ')';
};
protoOf(Pair).component1_7eebsc_k$ = function () {
  return this.first_1;
};
protoOf(Pair).component2_7eebsb_k$ = function () {
  return this.second_1;
};
protoOf(Pair).hashCode = function () {
  var result = this.first_1 == null ? 0 : hashCode_0(this.first_1);
  result = imul_0(result, 31) + (this.second_1 == null ? 0 : hashCode_0(this.second_1)) | 0;
  return result;
};
protoOf(Pair).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Pair))
    return false;
  if (!equals(this.first_1, other.first_1))
    return false;
  if (!equals(this.second_1, other.second_1))
    return false;
  return true;
};
function to(_this__u8e3s4, that) {
  return new Pair(_this__u8e3s4, that);
}
function NaturalPageOrder$compare$lambda(it) {
  return it.get_value_j01efc_k$();
}
function NaturalPageOrder$compare$lambda_0(it) {
  return it.get_value_j01efc_k$();
}
function NaturalPageOrder() {
  NaturalPageOrder_instance = this;
  this.pieces_1 = Regex_init_$Create$('(\\d+|\\D+)');
}
protoOf(NaturalPageOrder).compare_n02wij_k$ = function (first, second) {
  var tmp = this.pieces_1.findAll$default_xha0o9_k$(first);
  var a = toList_0(map(tmp, NaturalPageOrder$compare$lambda));
  var tmp_0 = this.pieces_1.findAll$default_xha0o9_k$(second);
  var b = toList_0(map(tmp_0, NaturalPageOrder$compare$lambda_0));
  var inductionVariable = 0;
  var tmp0 = a.get_size_woubt6_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = b.get_size_woubt6_k$();
  var last = Math.min(tmp0, b_0);
  if (inductionVariable < last)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var x = a.get_c1px32_k$(i);
      var y = b.get_c1px32_k$(i);
      var tmp_1;
      var tmp_2;
      var tmp$ret$2;
      $l$block: {
        // Inline function 'kotlin.text.all' call
        var inductionVariable_0 = 0;
        while (inductionVariable_0 < charSequenceLength(x)) {
          var element = charSequenceGet(x, inductionVariable_0);
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if (!isDigit(element)) {
            tmp$ret$2 = false;
            break $l$block;
          }
        }
        tmp$ret$2 = true;
      }
      if (tmp$ret$2) {
        var tmp$ret$4;
        $l$block_0: {
          // Inline function 'kotlin.text.all' call
          var inductionVariable_1 = 0;
          while (inductionVariable_1 < charSequenceLength(y)) {
            var element_0 = charSequenceGet(y, inductionVariable_1);
            inductionVariable_1 = inductionVariable_1 + 1 | 0;
            if (!isDigit(element_0)) {
              tmp$ret$4 = false;
              break $l$block_0;
            }
          }
          tmp$ret$4 = true;
        }
        tmp_2 = tmp$ret$4;
      } else {
        tmp_2 = false;
      }
      if (tmp_2) {
        // Inline function 'kotlin.text.ifBlank' call
        var this_0 = trimStart(x, charArrayOf([_Char___init__impl__6a9atx(48)]));
        var tmp_3;
        if (isBlank(this_0)) {
          tmp_3 = '0';
        } else {
          tmp_3 = this_0;
        }
        var nx = tmp_3;
        // Inline function 'kotlin.text.ifBlank' call
        var this_1 = trimStart(y, charArrayOf([_Char___init__impl__6a9atx(48)]));
        var tmp_4;
        if (isBlank(this_1)) {
          tmp_4 = '0';
        } else {
          tmp_4 = this_1;
        }
        var ny = tmp_4;
        // Inline function 'kotlin.takeIf' call
        var this_2 = compareTo(nx.length, ny.length);
        var tmp_5;
        if (!(this_2 === 0)) {
          tmp_5 = this_2;
        } else {
          tmp_5 = null;
        }
        var tmp0_elvis_lhs = tmp_5;
        tmp_1 = tmp0_elvis_lhs == null ? compareTo(nx, ny) : tmp0_elvis_lhs;
      } else {
        tmp_1 = compareTo_0(x, y, true);
      }
      var diff = tmp_1;
      if (!(diff === 0))
        return diff;
    }
     while (inductionVariable < last);
  return compareTo(a.get_size_woubt6_k$(), b.get_size_woubt6_k$());
};
var NaturalPageOrder_instance;
function NaturalPageOrder_getInstance() {
  if (NaturalPageOrder_instance == null)
    new NaturalPageOrder();
  return NaturalPageOrder_instance;
}
function PageRegion(left, top, right, bottom) {
  this.left_1 = left;
  this.top_1 = top;
  this.right_1 = right;
  this.bottom_1 = bottom;
}
protoOf(PageRegion).get_width_j0q4yl_k$ = function () {
  return this.right_1 - this.left_1 | 0;
};
protoOf(PageRegion).get_height_e7t92o_k$ = function () {
  return this.bottom_1 - this.top_1 | 0;
};
protoOf(PageRegion).copy_my5h57_k$ = function (left, top, right, bottom) {
  return new PageRegion(left, top, right, bottom);
};
protoOf(PageRegion).copy$default_3bk1ze_k$ = function (left, top, right, bottom, $super) {
  left = left === VOID ? this.left_1 : left;
  top = top === VOID ? this.top_1 : top;
  right = right === VOID ? this.right_1 : right;
  bottom = bottom === VOID ? this.bottom_1 : bottom;
  return $super === VOID ? this.copy_my5h57_k$(left, top, right, bottom) : $super.copy_my5h57_k$.call(this, left, top, right, bottom);
};
protoOf(PageRegion).toString = function () {
  return 'PageRegion(left=' + this.left_1 + ', top=' + this.top_1 + ', right=' + this.right_1 + ', bottom=' + this.bottom_1 + ')';
};
protoOf(PageRegion).hashCode = function () {
  var result = this.left_1;
  result = imul_0(result, 31) + this.top_1 | 0;
  result = imul_0(result, 31) + this.right_1 | 0;
  result = imul_0(result, 31) + this.bottom_1 | 0;
  return result;
};
protoOf(PageRegion).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PageRegion))
    return false;
  if (!(this.left_1 === other.left_1))
    return false;
  if (!(this.top_1 === other.top_1))
    return false;
  if (!(this.right_1 === other.right_1))
    return false;
  if (!(this.bottom_1 === other.bottom_1))
    return false;
  return true;
};
function cutVertical($this, area, viewWidth, viewHeight, overlapPercent) {
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(area.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.div' call
  var this_1 = multiply(this_0, fromInt(viewHeight));
  var tmp$ret$1 = divide(this_1, fromInt(viewWidth));
  var segment = convertToInt(coerceIn(tmp$ret$1, new Long(1, 0), fromInt(area.get_height_e7t92o_k$())));
  if (segment >= area.get_height_e7t92o_k$())
    return listOf(area);
  var tmp0 = fromInt(segment);
  // Inline function 'kotlin.Long.times' call
  var other = coerceIn_0(overlapPercent, 0, 50);
  // Inline function 'kotlin.Long.div' call
  var this_2 = multiply(tmp0, fromInt(other));
  var tmp$ret$3 = divide(this_2, fromInt(100));
  var overlap = convertToInt(tmp$ret$3);
  // Inline function 'kotlin.collections.mutableListOf' call
  var regions = ArrayList_init_$Create$();
  var top = area.top_1;
  $l$loop: while (top < area.bottom_1) {
    // Inline function 'kotlin.Long.plus' call
    var this_3 = fromInt(top);
    var tmp$ret$5 = add(this_3, fromInt(segment));
    var bottom = convertToInt(coerceAtMost(tmp$ret$5, fromInt(area.bottom_1)));
    // Inline function 'kotlin.collections.plusAssign' call
    var element = new PageRegion(area.left_1, top, area.right_1, bottom);
    regions.add_utx5q5_k$(element);
    if (bottom === area.bottom_1)
      break $l$loop;
    top = coerceAtLeast(bottom - overlap | 0, top + 1 | 0);
    // Inline function 'kotlin.require' call
    if (!(regions.get_size_woubt6_k$() <= 5000)) {
      var message = 'Too many slices: choose fewer pages or reduce overlap';
      throw IllegalArgumentException_init_$Create$_0(toString_1(message));
    }
  }
  return regions;
}
function PageSlicePlanner() {
}
protoOf(PageSlicePlanner).plan_gmrfd9_k$ = function (sourceWidth, sourceHeight, viewWidth, viewHeight, layout, splitSpreads, rightToLeft, overlapPercent, orientation) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(sourceWidth > 0 && sourceHeight > 0 && viewWidth > 0 && viewHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var whole = new PageRegion(0, 0, sourceWidth, sourceHeight);
  var strip;
  switch (layout) {
    case 'WEBTOON':
      strip = true;
      break;
    case 'PAGED':
      strip = false;
      break;
    default:
      strip = compare(fromInt(sourceHeight), multiply(fromInt(sourceWidth), new Long(3, 0))) > 0;
      break;
  }
  if (strip)
    return cutVertical(this, whole, viewWidth, viewHeight, overlapPercent);
  var tmp;
  if (splitSpreads && compare(multiply(fromInt(sourceWidth), new Long(100, 0)), multiply(fromInt(sourceHeight), new Long(135, 0))) > 0 && sourceWidth >= 2) {
    var mid = sourceWidth / 2 | 0;
    var left = new PageRegion(0, 0, mid, sourceHeight);
    var right = new PageRegion(mid, 0, sourceWidth, sourceHeight);
    tmp = rightToLeft ? listOf_0([right, left]) : listOf_0([left, right]);
  } else {
    tmp = listOf(whole);
  }
  var pieces = tmp;
  if (!(orientation === 'LANDSCAPE'))
    return pieces;
  // Inline function 'kotlin.collections.flatMap' call
  // Inline function 'kotlin.collections.flatMapTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s = pieces.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var list = compare(multiply(fromInt(element.get_height_e7t92o_k$()), new Long(100, 0)), multiply(fromInt(element.get_width_j0q4yl_k$()), new Long(115, 0))) > 0 ? cutVertical(PageSlicePlanner_instance, element, viewWidth, viewHeight, overlapPercent) : listOf(element);
    addAll(destination, list);
  }
  return destination;
};
var PageSlicePlanner_instance;
function PageSlicePlanner_getInstance() {
  return PageSlicePlanner_instance;
}
function PanelFitSlice(region, landscape) {
  this.region_1 = region;
  this.landscape_1 = landscape;
}
protoOf(PanelFitSlice).toString = function () {
  return 'PanelFitSlice(region=' + this.region_1.toString() + ', landscape=' + this.landscape_1 + ')';
};
protoOf(PanelFitSlice).hashCode = function () {
  var result = this.region_1.hashCode();
  result = imul_0(result, 31) + getBooleanHashCode(this.landscape_1) | 0;
  return result;
};
protoOf(PanelFitSlice).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelFitSlice))
    return false;
  if (!this.region_1.equals(other.region_1))
    return false;
  if (!(this.landscape_1 === other.landscape_1))
    return false;
  return true;
};
function PanelAutoFit() {
  PanelAutoFit_instance = this;
  this.MIN_IMPROVEMENT_PERCENT_1 = new Long(125, 0);
}
protoOf(PanelAutoFit).occupiedFraction_6s277v_k$ = function (region, viewportWidth, viewportHeight) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(region.get_width_j0q4yl_k$() > 0 && region.get_height_e7t92o_k$() > 0 && viewportWidth > 0 && viewportHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp0 = viewportWidth / region.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = viewportHeight / region.get_height_e7t92o_k$();
  var scale = Math.min(tmp0, b);
  return region.get_width_j0q4yl_k$() * scale * (region.get_height_e7t92o_k$() * scale) / (viewportWidth * viewportHeight);
};
protoOf(PanelAutoFit).landscapeFor_v3qao3_k$ = function (region, portraitWidth, portraitHeight) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(portraitWidth > 0 && portraitHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var portrait = this.occupiedFraction_6s277v_k$(region, portraitWidth, portraitHeight);
  var landscape = this.occupiedFraction_6s277v_k$(region, portraitHeight, portraitWidth);
  return landscape * 100.0 >= portrait * toNumber(new Long(125, 0)) && landscape > portrait + 0.05;
};
protoOf(PanelAutoFit).landscapeForMaximumFill_l4f8d2_k$ = function (region, portraitWidth, portraitHeight) {
  var portrait = this.occupiedFraction_6s277v_k$(region, portraitWidth, portraitHeight);
  var landscape = this.occupiedFraction_6s277v_k$(region, portraitHeight, portraitWidth);
  return landscape > portrait + 1.0E-9;
};
protoOf(PanelAutoFit).refitFinalSlices_687p0w_k$ = function (slices, portraitWidth, portraitHeight) {
  var tmp;
  // Inline function 'kotlin.collections.isNotEmpty' call
  if (!slices.isEmpty_y1axqb_k$()) {
    tmp = slices.get_size_woubt6_k$() <= 32;
  } else {
    tmp = false;
  }
  // Inline function 'kotlin.require' call
  if (!tmp) {
    var message = 'Invalid final slice count';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(slices, 10));
  var _iterator__ex2g4s = slices.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$3 = new PanelFitSlice(item, PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(item, portraitWidth, portraitHeight));
    destination.add_utx5q5_k$(tmp$ret$3);
  }
  return destination;
};
protoOf(PanelAutoFit).plan_3x7k32_k$ = function (panels, portraitWidth, portraitHeight, rightToLeft, overlapPercent, preserveWholePanels) {
  // Inline function 'kotlin.require' call
  if (!(panels.get_size_woubt6_k$() <= 32)) {
    var message = 'Too many detected panels';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.collections.flatMap' call
  // Inline function 'kotlin.collections.flatMapTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s = panels.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var landscape = PanelAutoFit_getInstance().landscapeFor_v3qao3_k$(element, portraitWidth, portraitHeight);
    var vw = landscape ? portraitHeight : portraitWidth;
    var vh = landscape ? portraitWidth : portraitHeight;
    // Inline function 'kotlin.collections.map' call
    var this_0 = PanelViewportPlanner_getInstance().plan_dq0u1c_k$(element, vw, vh, rightToLeft, overlapPercent, preserveWholePanels);
    // Inline function 'kotlin.collections.mapTo' call
    var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_0, 10));
    var _iterator__ex2g4s_0 = this_0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var item = _iterator__ex2g4s_0.next_20eer_k$();
      var tmp$ret$2 = new PanelFitSlice(item, landscape);
      destination_0.add_utx5q5_k$(tmp$ret$2);
    }
    var list = destination_0;
    addAll(destination, list);
  }
  return destination;
};
var PanelAutoFit_instance;
function PanelAutoFit_getInstance() {
  if (PanelAutoFit_instance == null)
    new PanelAutoFit();
  return PanelAutoFit_instance;
}
function expand$overlap(a, b, c, d) {
  // Inline function 'kotlin.comparisons.minOf' call
  var tmp = Math.min(b, d);
  // Inline function 'kotlin.comparisons.maxOf' call
  var tmp$ret$1 = Math.max(a, c);
  return coerceAtLeast(tmp - tmp$ret$1 | 0, 0);
}
function PanelContextPeek() {
}
protoOf(PanelContextPeek).expand_3452av_k$ = function (regions, sourceWidth, sourceHeight, percent) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(sourceWidth > 0 && sourceHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  if (regions.get_size_woubt6_k$() < 2 || percent <= 0)
    return regions;
  var pct = coerceIn_0(percent, 0, 8);
  var canvas = new PageRegion(0, 0, sourceWidth, sourceHeight);
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(regions, 10));
  var _iterator__ex2g4s = regions.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    // Inline function 'kotlin.require' call
    // Inline function 'kotlin.require' call
    if (!(item.left_1 >= 0 && item.top_1 >= 0 && item.right_1 <= sourceWidth && item.bottom_1 <= sourceHeight)) {
      var message_0 = 'Failed requirement.';
      throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
    }
    var dx = coerceAtLeast(imul_0(item.get_width_j0q4yl_k$(), pct) / 100 | 0, 1);
    var dy = coerceAtLeast(imul_0(item.get_height_e7t92o_k$(), pct) / 100 | 0, 1);
    var left = item.left_1;
    var right = item.right_1;
    var top = item.top_1;
    var bottom = item.bottom_1;
    var _iterator__ex2g4s_0 = regions.iterator_jk1svi_k$();
    $l$loop: while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var other = _iterator__ex2g4s_0.next_20eer_k$();
      if (other === item || other.equals(item))
        continue $l$loop;
      var tmp = imul_0(expand$overlap(item.left_1, item.right_1, other.left_1, other.right_1), 2);
      var tmp0 = item.get_width_j0q4yl_k$();
      // Inline function 'kotlin.comparisons.minOf' call
      var b = other.get_width_j0q4yl_k$();
      if (tmp >= Math.min(tmp0, b)) {
        var gapAbove = item.top_1 - other.bottom_1 | 0;
        var gapBelow = other.top_1 - item.bottom_1 | 0;
        if ((-dy | 0) <= gapAbove ? gapAbove <= dy : false) {
          var tmp0_0 = top;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_0 = other.bottom_1 - (dy / 2 | 0) | 0;
          top = Math.min(tmp0_0, b_0);
        }
        if ((-dy | 0) <= gapBelow ? gapBelow <= dy : false) {
          var tmp0_1 = bottom;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_1 = other.top_1 + (dy / 2 | 0) | 0;
          bottom = Math.max(tmp0_1, b_1);
        }
      }
      var tmp_0 = imul_0(expand$overlap(item.top_1, item.bottom_1, other.top_1, other.bottom_1), 2);
      var tmp0_2 = item.get_height_e7t92o_k$();
      // Inline function 'kotlin.comparisons.minOf' call
      var b_2 = other.get_height_e7t92o_k$();
      if (tmp_0 >= Math.min(tmp0_2, b_2)) {
        var gapLeft = item.left_1 - other.right_1 | 0;
        var gapRight = other.left_1 - item.right_1 | 0;
        if ((-dx | 0) <= gapLeft ? gapLeft <= dx : false) {
          var tmp0_3 = left;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_3 = other.right_1 - (dx / 2 | 0) | 0;
          left = Math.min(tmp0_3, b_3);
        }
        if ((-dx | 0) <= gapRight ? gapRight <= dx : false) {
          var tmp0_4 = right;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_4 = other.left_1 + (dx / 2 | 0) | 0;
          right = Math.max(tmp0_4, b_4);
        }
      }
    }
    var tmp_1 = left;
    var tmp0_5 = canvas.left_1;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b_5 = item.left_1 - imul_0(dx, 2) | 0;
    var tmp$ret$12 = Math.max(tmp0_5, b_5);
    var tmp_2 = coerceAtLeast(tmp_1, tmp$ret$12);
    var tmp_3 = top;
    var tmp0_6 = canvas.top_1;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b_6 = item.top_1 - imul_0(dy, 2) | 0;
    var tmp$ret$13 = Math.max(tmp0_6, b_6);
    var tmp_4 = coerceAtLeast(tmp_3, tmp$ret$13);
    var tmp_5 = right;
    var tmp0_7 = canvas.right_1;
    // Inline function 'kotlin.comparisons.minOf' call
    var b_7 = item.right_1 + imul_0(dx, 2) | 0;
    var tmp$ret$14 = Math.min(tmp0_7, b_7);
    var tmp_6 = coerceAtMost_0(tmp_5, tmp$ret$14);
    var tmp_7 = bottom;
    var tmp0_8 = canvas.bottom_1;
    // Inline function 'kotlin.comparisons.minOf' call
    var b_8 = item.bottom_1 + imul_0(dy, 2) | 0;
    var tmp$ret$15 = Math.min(tmp0_8, b_8);
    var tmp$ret$16 = new PageRegion(tmp_2, tmp_4, tmp_6, coerceAtMost_0(tmp_7, tmp$ret$15));
    destination.add_utx5q5_k$(tmp$ret$16);
  }
  return destination;
};
var PanelContextPeek_instance;
function PanelContextPeek_getInstance() {
  return PanelContextPeek_instance;
}
function PanelPlan(regions, usedFullPageFallback, reason, preserveSingleFrame, allowSingleEdgeZoom) {
  preserveSingleFrame = preserveSingleFrame === VOID ? false : preserveSingleFrame;
  allowSingleEdgeZoom = allowSingleEdgeZoom === VOID ? false : allowSingleEdgeZoom;
  this.regions_1 = regions;
  this.usedFullPageFallback_1 = usedFullPageFallback;
  this.reason_1 = reason;
  this.preserveSingleFrame_1 = preserveSingleFrame;
  this.allowSingleEdgeZoom_1 = allowSingleEdgeZoom;
}
protoOf(PanelPlan).toString = function () {
  return 'PanelPlan(regions=' + toString_1(this.regions_1) + ', usedFullPageFallback=' + this.usedFullPageFallback_1 + ', reason=' + this.reason_1 + ', preserveSingleFrame=' + this.preserveSingleFrame_1 + ', allowSingleEdgeZoom=' + this.allowSingleEdgeZoom_1 + ')';
};
protoOf(PanelPlan).hashCode = function () {
  var result = hashCode_0(this.regions_1);
  result = imul_0(result, 31) + getBooleanHashCode(this.usedFullPageFallback_1) | 0;
  result = imul_0(result, 31) + getStringHashCode(this.reason_1) | 0;
  result = imul_0(result, 31) + getBooleanHashCode(this.preserveSingleFrame_1) | 0;
  result = imul_0(result, 31) + getBooleanHashCode(this.allowSingleEdgeZoom_1) | 0;
  return result;
};
protoOf(PanelPlan).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelPlan))
    return false;
  if (!equals(this.regions_1, other.regions_1))
    return false;
  if (!(this.usedFullPageFallback_1 === other.usedFullPageFallback_1))
    return false;
  if (!(this.reason_1 === other.reason_1))
    return false;
  if (!(this.preserveSingleFrame_1 === other.preserveSingleFrame_1))
    return false;
  if (!(this.allowSingleEdgeZoom_1 === other.allowSingleEdgeZoom_1))
    return false;
  return true;
};
function PanelDebugEvent(stage, region, decision, detail) {
  this.stage_1 = stage;
  this.region_1 = region;
  this.decision_1 = decision;
  this.detail_1 = detail;
}
protoOf(PanelDebugEvent).toString = function () {
  return 'PanelDebugEvent(stage=' + this.stage_1 + ', region=' + this.region_1.toString() + ', decision=' + this.decision_1 + ', detail=' + this.detail_1 + ')';
};
protoOf(PanelDebugEvent).hashCode = function () {
  var result = getStringHashCode(this.stage_1);
  result = imul_0(result, 31) + this.region_1.hashCode() | 0;
  result = imul_0(result, 31) + getStringHashCode(this.decision_1) | 0;
  result = imul_0(result, 31) + getStringHashCode(this.detail_1) | 0;
  return result;
};
protoOf(PanelDebugEvent).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDebugEvent))
    return false;
  if (!(this.stage_1 === other.stage_1))
    return false;
  if (!this.region_1.equals(other.region_1))
    return false;
  if (!(this.decision_1 === other.decision_1))
    return false;
  if (!(this.detail_1 === other.detail_1))
    return false;
  return true;
};
function alternateCleanVerticalSeams($this, row) {
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(row.get_width_j0q4yl_k$(), 18) / 100 | 0;
  var margin = Math.max(8, b);
  if (row.get_width_j0q4yl_k$() <= (imul_0(2, margin) + 3 | 0) || row.get_height_e7t92o_k$() < 40)
    return emptyList();
  // Inline function 'kotlin.collections.mutableListOf' call
  var gaps = ArrayList_init_$Create$();
  var start = {_v: -1};
  // Inline function 'kotlin.collections.mutableListOf' call
  var paleAxes = ArrayList_init_$Create$();
  var end = row.right_1 - margin | 0;
  var inductionVariable = row.left_1 + margin | 0;
  if (inductionVariable < end)
    $l$loop: do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var white = 0;
      var dark = 0;
      var inductionVariable_0 = row.top_1;
      var last = row.bottom_1;
      if (inductionVariable_0 < last)
        do {
          var y = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var lightness = $this.gray_1[imul_0(y, $this.width_1) + x | 0] & 255;
          if (lightness >= 247) {
            white = white + 1 | 0;
          }
          if (lightness < 220) {
            dark = dark + 1 | 0;
          }
        }
         while (inductionVariable_0 < last);
      var tmp;
      // Inline function 'kotlin.Long.times' call
      var this_0 = fromInt(white);
      var tmp_0 = multiply(this_0, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_1 = fromInt(row.get_height_e7t92o_k$());
      var tmp$ret$4 = multiply(this_1, fromInt(97));
      if (compare(tmp_0, tmp$ret$4) >= 0) {
        // Inline function 'kotlin.Long.times' call
        var this_2 = fromInt(dark);
        var tmp_1 = multiply(this_2, fromInt(100));
        // Inline function 'kotlin.Long.times' call
        var this_3 = fromInt(row.get_height_e7t92o_k$());
        var tmp$ret$6 = multiply(this_3, fromInt(2));
        tmp = compare(tmp_1, tmp$ret$6) <= 0;
      } else {
        tmp = false;
      }
      var plausible = tmp;
      if (!plausible) {
        alternateCleanVerticalSeams$finish(start, paleAxes, gaps, x);
        continue $l$loop;
      }
      if (start._v < 0) {
        start._v = x;
      }
      // Inline function 'kotlin.collections.plusAssign' call
      var element = to(x, dark);
      paleAxes.add_utx5q5_k$(element);
    }
     while (inductionVariable < end);
  alternateCleanVerticalSeams$finish(start, paleAxes, gaps, end);
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp_2 = PanelDetectionCore$Detector$alternateCleanVerticalSeams$lambda;
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_4 = new sam$kotlin_Comparator$0_0(tmp_2);
  var tmp_3 = PanelDetectionCore$Detector$alternateCleanVerticalSeams$lambda_0(this_4);
  var tmp$ret$9 = new sam$kotlin_Comparator$0_0(tmp_3);
  // Inline function 'kotlin.collections.map' call
  var this_5 = take(sortedWith(gaps, tmp$ret$9), 12);
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_5, 10));
  var _iterator__ex2g4s = this_5.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$10 = item.axis_1;
    destination.add_utx5q5_k$(tmp$ret$10);
  }
  return destination;
}
function paleGrayRowSeam($this, region) {
  if (region.get_width_j0q4yl_k$() < 80 || region.get_height_e7t92o_k$() < 84)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = region.get_height_e7t92o_k$() / 5 | 0;
  var minChild = Math.max(20, b);
  var first = region.top_1 + minChild | 0;
  var last = region.bottom_1 - minChild | 0;
  if ((last - first | 0) < 8)
    return null;
  // Inline function 'kotlin.collections.mutableListOf' call
  var gaps = ArrayList_init_$Create$();
  var start = -1;
  var inductionVariable = first;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var pale = true;
      var base = imul_0(y, $this.width_1);
      var inductionVariable_0 = region.left_1;
      var last_0 = region.right_1;
      if (inductionVariable_0 < last_0)
        $l$loop: do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if (($this.gray_1[base + x | 0] & 255) < 225) {
            pale = false;
            break $l$loop;
          }
        }
         while (inductionVariable_0 < last_0);
      if (pale && start < 0)
        start = y;
      if ((!pale || y === (last - 1 | 0)) && start >= 0) {
        var end = pale ? y + 1 | 0 : y;
        var tmp = end - start | 0;
        // Inline function 'kotlin.comparisons.maxOf' call
        var b_0 = region.get_height_e7t92o_k$() / 70 | 0;
        if (tmp >= Math.max(6, b_0)) {
          // Inline function 'kotlin.collections.plusAssign' call
          var element = to(start, end);
          gaps.add_utx5q5_k$(element);
        }
        start = -1;
      }
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.collections.sortedByDescending' call
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp_0 = PanelDetectionCore$Detector$paleGrayRowSeam$lambda;
  var tmp$ret$4 = new sam$kotlin_Comparator$0_3(tmp_0);
  var tmp$ret$5 = sortedWith(gaps, tmp$ret$4);
  var _iterator__ex2g4s = take(tmp$ret$5, 12).iterator_jk1svi_k$();
  $l$loop_0: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var _destruct__k2r9zo = _iterator__ex2g4s.next_20eer_k$();
    var begin = _destruct__k2r9zo.component1_7eebsc_k$();
    var end_0 = _destruct__k2r9zo.component2_7eebsb_k$();
    var mid = (begin + end_0 | 0) / 2 | 0;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b_1 = region.get_height_e7t92o_k$() / 25 | 0;
    var protect = Math.max(6, b_1);
    if ((mid - protect | 0) < begin || (mid + protect | 0) >= end_0)
      continue $l$loop_0;
    var upper = region.copy$default_3bk1ze_k$(VOID, VOID, VOID, mid);
    var lower = region.copy$default_3bk1ze_k$(VOID, mid);
    if (paleGrayRowSeam$illustratedAcross($this, upper) && paleGrayRowSeam$illustratedAcross($this, lower))
      return mid;
  }
  return null;
}
function partialVerticalGutter($this, r) {
  if (r.get_width_j0q4yl_k$() < 72 || r.get_height_e7t92o_k$() < 48)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(r.get_width_j0q4yl_k$(), 5) / 100 | 0;
  var margin = Math.max(8, b);
  var top = r.top_1 + (r.get_height_e7t92o_k$() / 8 | 0) | 0;
  var bottom = r.bottom_1 - (r.get_height_e7t92o_k$() / 8 | 0) | 0;
  if (bottom <= top)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = r.get_width_j0q4yl_k$() / 500 | 0;
  var band = Math.max(0, b_0);
  var best = null;
  var scoreBest = 0;
  var inductionVariable = r.left_1 + margin | 0;
  var last = r.right_1 - margin | 0;
  if (inductionVariable < last)
    $l$loop_5: do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var corridor = 0;
      var inductionVariable_0 = -band | 0;
      if (inductionVariable_0 <= band)
        do {
          var dx = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          corridor = corridor + partialVerticalGutter$darkness(top, bottom, $this, x + dx | 0) | 0;
        }
         while (!(dx === band));
      corridor = corridor / (imul_0(band, 2) + 1 | 0) | 0;
      if (corridor > 7)
        continue $l$loop_5;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_1 = r.get_width_j0q4yl_k$() / 10 | 0;
      var reach = Math.max(5, b_1);
      if ((x - reach | 0) <= r.left_1 || (x + reach | 0) >= r.right_1)
        continue $l$loop_5;
      var tmp0 = partialVerticalGutter$darkness(top, bottom, $this, x - reach | 0);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_2 = reach / 2 | 0;
      var tmp$ret$3 = Math.max(4, b_2);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_3 = partialVerticalGutter$darkness(top, bottom, $this, x - tmp$ret$3 | 0);
      var leftInk = Math.max(tmp0, b_3);
      var tmp0_0 = partialVerticalGutter$darkness(top, bottom, $this, x + reach | 0);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_4 = partialVerticalGutter$darkness(top, bottom, $this, x + (reach / 2 | 0) | 0);
      var rightInk = Math.max(tmp0_0, b_4);
      if (leftInk < 14 || rightInk < 14)
        continue $l$loop_5;
      var fullInk = 0;
      var inductionVariable_1 = r.top_1;
      var last_0 = r.bottom_1;
      if (inductionVariable_1 < last_0)
        do {
          var y = inductionVariable_1;
          inductionVariable_1 = inductionVariable_1 + 1 | 0;
          if (($this.gray_1[imul_0(y, $this.width_1) + x | 0] & 255) < 220) {
            fullInk = fullInk + 1 | 0;
          }
        }
         while (inductionVariable_1 < last_0);
      if (imul_0(fullInk, 100) > imul_0(r.get_height_e7t92o_k$(), 10))
        continue $l$loop_5;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_5 = r.get_width_j0q4yl_k$() / 35 | 0;
      var guard = Math.max(5, b_5);
      var crossing = false;
      var progression = step(until(r.top_1, r.bottom_1), 2);
      var inductionVariable_2 = progression.first_1;
      var last_1 = progression.last_1;
      var step_0 = progression.step_1;
      if (step_0 > 0 && inductionVariable_2 <= last_1 || (step_0 < 0 && last_1 <= inductionVariable_2))
        $l$loop_4: do {
          var y_0 = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + step_0 | 0;
          var run = 0;
          var inductionVariable_3 = -guard | 0;
          if (inductionVariable_3 <= guard)
            $l$loop_3: do {
              var dx_0 = inductionVariable_3;
              inductionVariable_3 = inductionVariable_3 + 1 | 0;
              if (($this.gray_1[(imul_0(y_0, $this.width_1) + x | 0) + dx_0 | 0] & 255) < 180) {
                run = run + 1 | 0;
                if (run >= (guard + 2 | 0)) {
                  crossing = true;
                  break $l$loop_3;
                }
              } else
                run = 0;
            }
             while (!(dx_0 === guard));
          if (crossing)
            break $l$loop_4;
        }
         while (!(y_0 === last_1));
      if (crossing)
        continue $l$loop_5;
      // Inline function 'kotlin.comparisons.minOf' call
      var score = Math.min(leftInk, rightInk) - corridor | 0;
      if (score > scoreBest) {
        best = x;
        scoreBest = score;
      }
    }
     while (inductionVariable < last);
  return best;
}
function thinLineGutter($this, r, horizontal) {
  var length = horizontal ? r.get_height_e7t92o_k$() : r.get_width_j0q4yl_k$();
  var span = horizontal ? r.get_width_j0q4yl_k$() : r.get_height_e7t92o_k$();
  var origin = horizontal ? r.top_1 : r.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(horizontal ? $this.height_1 : $this.width_1, 3) / 100 | 0;
  var minChild = Math.max(8, b);
  if (length < (imul_0(minChild, 2) + 6 | 0) || span < 28)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = span / 350 | 0;
  var step = Math.max(1, b_0);
  var best = null;
  var bestScore = 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = length / 14 | 0;
  var reach = Math.max(4, b_1);
  var inductionVariable = origin + minChild | 0;
  var last = (origin + length | 0) - minChild | 0;
  if (inductionVariable < last)
    $l$loop_3: do {
      var axis = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      if (thinLineGutter$darkPercent(horizontal, r, $this, step, axis, 240) > 6 || thinLineGutter$darkPercent(horizontal, r, $this, step, axis, 180) > 2)
        continue $l$loop_3;
      if ((axis - reach | 0) <= origin || (axis + reach | 0) >= (origin + length | 0))
        continue $l$loop_3;
      var tmp0 = thinLineGutter$darkPercent(horizontal, r, $this, step, axis - reach | 0, 220);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_2 = reach / 2 | 0;
      var tmp$ret$3 = Math.max(2, b_2);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_3 = thinLineGutter$darkPercent(horizontal, r, $this, step, axis - tmp$ret$3 | 0, 220);
      var before = Math.max(tmp0, b_3);
      var tmp0_0 = thinLineGutter$darkPercent(horizontal, r, $this, step, axis + reach | 0, 220);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_4 = reach / 2 | 0;
      var tmp$ret$5 = Math.max(2, b_4);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_5 = thinLineGutter$darkPercent(horizontal, r, $this, step, axis + tmp$ret$5 | 0, 220);
      var after = Math.max(tmp0_0, b_5);
      if (before < 18 || after < 18)
        continue $l$loop_3;
      var bridges = 0;
      var longestBridge = 0;
      var consecutiveBridges = 0;
      var samples = 0;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_6 = length / 55 | 0;
      var radius = Math.max(3, b_6);
      var cross = horizontal ? r.left_1 : r.top_1;
      var limit = horizontal ? r.right_1 : r.bottom_1;
      while (cross < limit) {
        var run = 0;
        var bridged = false;
        var inductionVariable_0 = -radius | 0;
        if (inductionVariable_0 <= radius)
          $l$loop_2: do {
            var offset = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            var pos = axis + offset | 0;
            var index = horizontal ? imul_0(pos, $this.width_1) + cross | 0 : imul_0(cross, $this.width_1) + pos | 0;
            if (($this.gray_1[index] & 255) < 180) {
              run = run + 1 | 0;
              if (run >= (radius + 2 | 0)) {
                bridged = true;
                break $l$loop_2;
              }
            } else
              run = 0;
          }
           while (!(offset === radius));
        samples = samples + 1 | 0;
        if (bridged) {
          bridges = bridges + 1 | 0;
          consecutiveBridges = consecutiveBridges + 1 | 0;
          var tmp0_1 = longestBridge;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_7 = consecutiveBridges;
          longestBridge = Math.max(tmp0_1, b_7);
        } else
          consecutiveBridges = 0;
        cross = cross + step | 0;
      }
      if (imul_0(bridges, 100) > imul_0(samples, 3) || imul_0(longestBridge, 100) > imul_0(samples, 2))
        continue $l$loop_3;
      // Inline function 'kotlin.comparisons.minOf' call
      var score = Math.min(before, after) - thinLineGutter$darkPercent(horizontal, r, $this, step, axis, 240) | 0;
      if (score > bestScore) {
        bestScore = score;
        best = axis;
      }
    }
     while (inductionVariable < last);
  return best;
}
function bestGutter($this, r, horizontal) {
  var length = horizontal ? r.get_height_e7t92o_k$() : r.get_width_j0q4yl_k$();
  var span = horizontal ? r.get_width_j0q4yl_k$() : r.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(horizontal ? $this.height_1 : $this.width_1, 3) / 100 | 0;
  var minChild = Math.max(8, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(length, 3) / 100 | 0;
  var margin = Math.max(minChild, b_0);
  if (length <= (imul_0(margin, 2) + 3 | 0) || span < 12)
    return null;
  var minGap = 1;
  var bestStart = -1;
  var bestEnd = -1;
  var runStart = -1;
  var origin = horizontal ? r.top_1 : r.left_1;
  var inductionVariable = origin + margin | 0;
  var last = (origin + length | 0) - margin | 0;
  if (inductionVariable < last)
    do {
      var axis = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var bright = 0;
      if (horizontal) {
        var offset = imul_0(axis, $this.width_1);
        var inductionVariable_0 = r.left_1;
        var last_0 = r.right_1;
        if (inductionVariable_0 < last_0)
          do {
            var x = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            if (($this.gray_1[offset + x | 0] & 255) >= 247) {
              bright = bright + 1 | 0;
            }
          }
           while (inductionVariable_0 < last_0);
      } else {
        var inductionVariable_1 = r.top_1;
        var last_1 = r.bottom_1;
        if (inductionVariable_1 < last_1)
          do {
            var y = inductionVariable_1;
            inductionVariable_1 = inductionVariable_1 + 1 | 0;
            if (($this.gray_1[imul_0(y, $this.width_1) + axis | 0] & 255) >= 247) {
              bright = bright + 1 | 0;
            }
          }
           while (inductionVariable_1 < last_1);
      }
      // Inline function 'kotlin.Long.times' call
      var this_0 = fromInt(bright);
      var tmp = multiply(this_0, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_1 = fromInt(span);
      var tmp$ret$3 = multiply(this_1, fromInt(97));
      var clear = compare(tmp, tmp$ret$3) >= 0;
      if (clear && runStart < 0)
        runStart = axis;
      if ((!clear || axis === (((origin + length | 0) - margin | 0) - 1 | 0)) && runStart >= 0) {
        var end = clear ? axis + 1 | 0 : axis;
        if ((end - runStart | 0) >= minGap && (end - runStart | 0) > (bestEnd - bestStart | 0)) {
          bestStart = runStart;
          bestEnd = end;
        }
        runStart = -1;
      }
    }
     while (inductionVariable < last);
  if (bestStart < 0)
    return null;
  var midpoint = (bestStart + bestEnd | 0) / 2 | 0;
  // Inline function 'kotlin.collections.filter' call
  var tmp0 = until(bestStart, bestEnd);
  // Inline function 'kotlin.collections.filterTo' call
  var destination = ArrayList_init_$Create$();
  var inductionVariable_2 = tmp0.first_1;
  var last_2 = tmp0.last_1;
  if (inductionVariable_2 <= last_2)
    do {
      var element = inductionVariable_2;
      inductionVariable_2 = inductionVariable_2 + 1 | 0;
      var it = element;
      if ((it - origin | 0) >= minChild && ((origin + length | 0) - it | 0) >= minChild) {
        destination.add_utx5q5_k$(element);
      }
    }
     while (!(element === last_2));
  // Inline function 'kotlin.collections.filter' call
  // Inline function 'kotlin.collections.filterTo' call
  var destination_0 = ArrayList_init_$Create$();
  var _iterator__ex2g4s = destination.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element_0 = _iterator__ex2g4s.next_20eer_k$();
    var tmp_0;
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(bestGutter$darkCount(horizontal, r, $this, element_0));
    var tmp$ret$7 = multiply(this_2, fromInt(200));
    if (compare(tmp$ret$7, fromInt(span)) <= 0) {
      tmp_0 = !bestGutter$crossesStroke(origin, length, span, horizontal, r, $this, element_0);
    } else {
      tmp_0 = false;
    }
    if (tmp_0) {
      destination_0.add_utx5q5_k$(element_0);
    }
  }
  var safe = destination_0;
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_1 = PanelDetectionCore$Detector$bestGutter$lambda(horizontal, r, $this);
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_3 = new sam$kotlin_Comparator$0_4(tmp_1);
  var tmp_2 = PanelDetectionCore$Detector$bestGutter$lambda_0(this_3, midpoint);
  var tmp$ret$12 = new sam$kotlin_Comparator$0_4(tmp_2);
  return minWithOrNull(safe, tmp$ret$12);
}
function adaptiveGutter($this, r, horizontal) {
  var tmp0_safe_receiver = adaptiveGutterCandidate($this, r, horizontal);
  return tmp0_safe_receiver == null ? null : tmp0_safe_receiver.first_1;
}
function adaptiveGutterCandidate($this, r, horizontal) {
  var length = horizontal ? r.get_height_e7t92o_k$() : r.get_width_j0q4yl_k$();
  var span = horizontal ? r.get_width_j0q4yl_k$() : r.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(horizontal ? $this.height_1 : $this.width_1, 3) / 100 | 0;
  var minChild = Math.max(8, b);
  if (length < (imul_0(minChild, 2) + 8 | 0) || span < 24)
    return null;
  var origin = horizontal ? r.top_1 : r.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = span / 300 | 0;
  var step_0 = Math.max(1, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = length / 320 | 0;
  var window_0 = Math.max(1, b_1);
  var tmp0 = imul_0(window_0, 3);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = length / 18 | 0;
  var flank = Math.max(tmp0, b_2);
  var bestAxis = null;
  var bestScore = 0;
  var inductionVariable = (origin + minChild | 0) + flank | 0;
  var last = ((origin + length | 0) - minChild | 0) - flank | 0;
  if (inductionVariable < last)
    $l$loop_3: do {
      var axis = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var corridor = 0;
      var inductionVariable_0 = -window_0 | 0;
      if (inductionVariable_0 <= window_0)
        do {
          var offset = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          corridor = corridor + adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis + offset | 0) | 0;
        }
         while (!(offset === window_0));
      corridor = corridor / (imul_0(window_0, 2) + 1 | 0) | 0;
      if (corridor > 12)
        continue $l$loop_3;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_3 = length / 35 | 0;
      var bridgeRadius = Math.max(5, b_3);
      var crossStart = horizontal ? r.left_1 : r.top_1;
      var crossEnd = horizontal ? r.right_1 : r.bottom_1;
      var blocked = false;
      var progression = step(until(crossStart, crossEnd), step_0);
      var inductionVariable_1 = progression.first_1;
      var last_0 = progression.last_1;
      var step_1 = progression.step_1;
      if (step_1 > 0 && inductionVariable_1 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_1))
        $l$loop_0: do {
          var cross = inductionVariable_1;
          inductionVariable_1 = inductionVariable_1 + step_1 | 0;
          var longestRun = 0;
          var run = 0;
          var inductionVariable_2 = axis - bridgeRadius | 0;
          var last_1 = axis + bridgeRadius | 0;
          if (inductionVariable_2 <= last_1)
            do {
              var position = inductionVariable_2;
              inductionVariable_2 = inductionVariable_2 + 1 | 0;
              var index = horizontal ? imul_0(position, $this.width_1) + cross | 0 : imul_0(cross, $this.width_1) + position | 0;
              if (($this.gray_1[index] & 255) < 180) {
                run = run + 1 | 0;
                var tmp0_0 = longestRun;
                // Inline function 'kotlin.comparisons.maxOf' call
                var b_4 = run;
                longestRun = Math.max(tmp0_0, b_4);
              } else
                run = 0;
            }
             while (!(position === last_1));
          if (longestRun >= (bridgeRadius + 2 | 0)) {
            blocked = true;
            break $l$loop_0;
          }
        }
         while (!(cross === last_0));
      if (blocked)
        continue $l$loop_3;
      var tmp0_1 = length / 3 | 0;
      var tmp0_2 = (axis - origin | 0) - 1 | 0;
      // Inline function 'kotlin.comparisons.minOf' call
      var b_5 = ((origin + length | 0) - axis | 0) - 1 | 0;
      // Inline function 'kotlin.comparisons.minOf' call
      var b_6 = Math.min(tmp0_2, b_5);
      var maxReach = Math.min(tmp0_1, b_6);
      if (maxReach < flank)
        continue $l$loop_3;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_7 = length / 9 | 0;
      var tmp = Math.max(flank, b_7);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_8 = length / 6 | 0;
      var tmp$ret$9 = Math.max(flank, b_8);
      // Inline function 'kotlin.collections.filter' call
      var tmp0_3 = listOf_0([flank, tmp, tmp$ret$9]);
      // Inline function 'kotlin.collections.filterTo' call
      var destination = ArrayList_init_$Create$();
      var _iterator__ex2g4s = tmp0_3.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        if (element <= maxReach) {
          destination.add_utx5q5_k$(element);
        }
      }
      var distances = destination;
      // Inline function 'kotlin.collections.maxOf' call
      var iterator = distances.iterator_jk1svi_k$();
      if (!iterator.hasNext_bitz1p_k$())
        throw NoSuchElementException_init_$Create$();
      var distance = iterator.next_20eer_k$();
      var maxValue = (adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis - distance | 0) + adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis - (distance / 2 | 0) | 0) | 0) / 2 | 0;
      while (iterator.hasNext_bitz1p_k$()) {
        var distance_0 = iterator.next_20eer_k$();
        var v = (adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis - distance_0 | 0) + adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis - (distance_0 / 2 | 0) | 0) | 0) / 2 | 0;
        if (compareTo(maxValue, v) < 0) {
          maxValue = v;
        }
      }
      var before = maxValue;
      // Inline function 'kotlin.collections.maxOf' call
      var iterator_0 = distances.iterator_jk1svi_k$();
      if (!iterator_0.hasNext_bitz1p_k$())
        throw NoSuchElementException_init_$Create$();
      var distance_1 = iterator_0.next_20eer_k$();
      var maxValue_0 = (adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis + distance_1 | 0) + adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis + (distance_1 / 2 | 0) | 0) | 0) / 2 | 0;
      while (iterator_0.hasNext_bitz1p_k$()) {
        var distance_2 = iterator_0.next_20eer_k$();
        var v_0 = (adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis + distance_2 | 0) + adaptiveGutterCandidate$inkRatio(horizontal, r, $this, step_0, axis + (distance_2 / 2 | 0) | 0) | 0) / 2 | 0;
        if (compareTo(maxValue_0, v_0) < 0) {
          maxValue_0 = v_0;
        }
      }
      var after = maxValue_0;
      if (before < 14 || after < 14)
        continue $l$loop_3;
      // Inline function 'kotlin.comparisons.minOf' call
      var score = Math.min(before, after) - corridor | 0;
      if (score > bestScore && score >= 12) {
        bestScore = score;
        bestAxis = axis;
      }
    }
     while (inductionVariable < last);
  var tmp0_safe_receiver = bestAxis;
  var tmp_0;
  if (tmp0_safe_receiver == null) {
    tmp_0 = null;
  } else {
    // Inline function 'kotlin.let' call
    tmp_0 = to(tmp0_safe_receiver, bestScore);
  }
  return tmp_0;
}
function sam$kotlin_Comparator$0_0(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_0).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_0).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_0).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_0).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_0).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_1(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_1).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_1).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_1).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_1).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_1).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_2(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_2).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_2).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_2).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_2).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_2).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_3(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_3).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_3).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_3).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_3).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_3).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_4(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_4).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_4).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_4).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_4).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_4).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function isShallowUnframedTier$hasFrameRail($row, this$0, start, end) {
  var inductionVariable = start;
  if (inductionVariable < end)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var dark = 0;
      var inductionVariable_0 = $row.left_1;
      var last = $row.right_1;
      if (inductionVariable_0 < last)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if ((this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255) < 220) {
            dark = dark + 1 | 0;
          }
        }
         while (inductionVariable_0 < last);
      // Inline function 'kotlin.Long.times' call
      var this_0 = fromInt(dark);
      var tmp = multiply(this_0, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_1 = fromInt($row.get_width_j0q4yl_k$());
      var tmp$ret$1 = multiply(this_1, fromInt(65));
      if (compare(tmp, tmp$ret$1) >= 0)
        return true;
    }
     while (inductionVariable < end);
  return false;
}
function alternateCleanVerticalSeams$finish(start, paleAxes, gaps, end) {
  var tmp;
  if (start._v >= 0) {
    // Inline function 'kotlin.collections.isNotEmpty' call
    tmp = !paleAxes.isEmpty_y1axqb_k$();
  } else {
    tmp = false;
  }
  if (tmp) {
    var midpoint = ((start._v + end | 0) - 1 | 0) / 2 | 0;
    // Inline function 'kotlin.comparisons.compareBy' call
    var tmp_0 = PanelDetectionCore$Detector$alternateCleanVerticalSeams$finish$lambda;
    // Inline function 'kotlin.comparisons.thenBy' call
    var this_0 = new sam$kotlin_Comparator$0_0(tmp_0);
    var tmp_1 = PanelDetectionCore$Detector$alternateCleanVerticalSeams$finish$lambda_0(this_0, midpoint);
    var tmp$ret$2 = new sam$kotlin_Comparator$0_0(tmp_1);
    var best = ensureNotNull(minWithOrNull(paleAxes, tmp$ret$2));
    // Inline function 'kotlin.collections.plusAssign' call
    var element = new PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap(start._v, end, best.first_1);
    gaps.add_utx5q5_k$(element);
  }
  start._v = -1;
  paleAxes.clear_j9egeb_k$();
}
function retryRejectedRowColumns$likelyIllustratedColumn($row, this$0, r) {
  var tmp;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(r.get_width_j0q4yl_k$());
  var tmp_0 = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt($row.get_width_j0q4yl_k$());
  var tmp$ret$1 = multiply(this_1, fromInt(18));
  if (compare(tmp_0, tmp$ret$1) < 0) {
    tmp = true;
  } else {
    var tmp0 = fromInt(r.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.times' call
    var other = r.get_height_e7t92o_k$();
    // Inline function 'kotlin.Long.times' call
    var this_2 = multiply(tmp0, fromInt(other));
    var tmp_1 = multiply(this_2, fromInt(100));
    var tmp0_0 = fromInt($row.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.times' call
    var other_0 = $row.get_height_e7t92o_k$();
    // Inline function 'kotlin.Long.times' call
    var this_3 = multiply(tmp0_0, fromInt(other_0));
    var tmp$ret$5 = multiply(this_3, fromInt(8));
    tmp = compare(tmp_1, tmp$ret$5) < 0;
  }
  if (tmp)
    return false;
  if (!this$0.hasContent_373tjo_k$(r) || this$0.isLikelyBorderFragment_dasckf_k$(r))
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = r.get_width_j0q4yl_k$() / 96 | 0;
  var dx = Math.max(1, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = r.get_height_e7t92o_k$() / 180 | 0;
  var dy = Math.max(1, b_0);
  var first = r.bottom_1;
  var last = r.top_1;
  var progression = step(until(r.top_1, r.bottom_1), dy);
  var inductionVariable = progression.first_1;
  var last_0 = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last_0 || (step_0 < 0 && last_0 <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var ink = 0;
      var progression_0 = step(until(r.left_1, r.right_1), dx);
      var inductionVariable_0 = progression_0.first_1;
      var last_1 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_1 || (step_1 < 0 && last_1 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          if ((this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255) < 220) {
            ink = ink + 1 | 0;
          }
        }
         while (!(x === last_1));
      if (ink >= 3) {
        var tmp0_1 = first;
        // Inline function 'kotlin.comparisons.minOf' call
        var b_1 = y;
        first = Math.min(tmp0_1, b_1);
        var tmp0_2 = last;
        // Inline function 'kotlin.comparisons.maxOf' call
        var b_2 = y;
        last = Math.max(tmp0_2, b_2);
      }
    }
     while (!(y === last_0));
  var tmp_2;
  if (first < last) {
    // Inline function 'kotlin.Long.times' call
    var this_4 = fromInt(last - first | 0);
    var tmp_3 = multiply(this_4, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_5 = fromInt(r.get_height_e7t92o_k$());
    var tmp$ret$11 = multiply(this_5, fromInt(48));
    tmp_2 = compare(tmp_3, tmp$ret$11) >= 0;
  } else {
    tmp_2 = false;
  }
  return tmp_2;
}
function retryRejectedRowColumns$safeVerticalSeam(this$0, r, axis) {
  if (axis <= (r.left_1 + 2 | 0) || axis >= (r.right_1 - 2 | 0))
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = r.get_height_e7t92o_k$() / 16 | 0;
  var edgeBand = Math.max(3, b);
  var tmp = 0;
  var tmp_0 = r.get_height_e7t92o_k$();
  var tmp_1 = new Int32Array(tmp_0);
  while (tmp < tmp_0) {
    tmp_1[tmp] = -1;
    tmp = tmp + 1 | 0;
  }
  var frameRuleCache = tmp_1;
  var inkOnAxis = 0;
  var inductionVariable = r.top_1;
  var last = r.bottom_1;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var center = retryRejectedRowColumns$safeVerticalSeam$value(this$0, y, axis);
      if (center < 235) {
        inkOnAxis = inkOnAxis + 1 | 0;
      }
      var nearEdge = (y - r.top_1 | 0) < edgeBand || ((r.bottom_1 - 1 | 0) - y | 0) < edgeBand;
      var tmp_2;
      if (center < 220 && nearEdge) {
        var tmp0 = numberRangeToNumber(-2, 2);
        var tmp$ret$2;
        $l$block_0: {
          // Inline function 'kotlin.collections.any' call
          var tmp_3;
          if (isInterface(tmp0, Collection)) {
            tmp_3 = tmp0.isEmpty_y1axqb_k$();
          } else {
            tmp_3 = false;
          }
          if (tmp_3) {
            tmp$ret$2 = false;
            break $l$block_0;
          }
          var inductionVariable_0 = tmp0.first_1;
          var last_0 = tmp0.last_1;
          if (inductionVariable_0 <= last_0)
            do {
              var element = inductionVariable_0;
              inductionVariable_0 = inductionVariable_0 + 1 | 0;
              var neighbor = y + element | 0;
              var tmp_4;
              var containsLower = r.top_1;
              if (neighbor < r.bottom_1 ? containsLower <= neighbor : false) {
                tmp_4 = retryRejectedRowColumns$safeVerticalSeam$fullWidthFrameRule(r, edgeBand, frameRuleCache, this$0, neighbor);
              } else {
                tmp_4 = false;
              }
              if (tmp_4) {
                tmp$ret$2 = true;
                break $l$block_0;
              }
            }
             while (!(element === last_0));
          tmp$ret$2 = false;
        }
        tmp_2 = tmp$ret$2;
      } else {
        tmp_2 = false;
      }
      var allowedFrame = tmp_2;
      if (center < 220 && !allowedFrame)
        return false;
      if (!allowedFrame && retryRejectedRowColumns$safeVerticalSeam$value(this$0, y, axis - 1 | 0) < 180 && center < 180 && retryRejectedRowColumns$safeVerticalSeam$value(this$0, y, axis + 1 | 0) < 180)
        return false;
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(inkOnAxis);
  var tmp_5 = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(r.get_height_e7t92o_k$());
  var tmp$ret$5 = multiply(this_1, fromInt(2));
  return compare(tmp_5, tmp$ret$5) <= 0;
}
function retryRejectedRowColumns$safeVerticalSeam$fullWidthFrameRule($r, edgeBand, frameRuleCache, this$0, y) {
  var relativeY = y - $r.top_1 | 0;
  if (relativeY >= edgeBand && relativeY < ($r.get_height_e7t92o_k$() - edgeBand | 0))
    return false;
  if (frameRuleCache[relativeY] >= 0)
    return frameRuleCache[relativeY] === 1;
  var dark = 0;
  var inductionVariable = $r.left_1;
  var last = $r.right_1;
  if (inductionVariable < last)
    do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      if ((this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255) < 220) {
        dark = dark + 1 | 0;
      }
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(dark);
  var tmp = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt($r.get_width_j0q4yl_k$());
  var tmp$ret$1 = multiply(this_1, fromInt(55));
  var rule = compare(tmp, tmp$ret$1) >= 0;
  frameRuleCache[relativeY] = rule ? 1 : 0;
  return rule;
}
function retryRejectedRowColumns$safeVerticalSeam$value(this$0, y, x) {
  return this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255;
}
function recoverDarkGutter$sample($horizontal, this$0, axis, across) {
  var x = $horizontal ? across : axis;
  var y = $horizontal ? axis : across;
  return this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255;
}
function recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, $horizontal, this$0, axis, predicate) {
  var matches = 0;
  var samples = 0;
  var progression = step(until(acrossStart, acrossEnd), sampleStep);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var across = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      samples = samples + 1 | 0;
      if (predicate(recoverDarkGutter$sample($horizontal, this$0, axis, across))) {
        matches = matches + 1 | 0;
      }
    }
     while (!(across === last));
  return samples === 0 ? 0 : imul_0(matches, 100) / samples | 0;
}
function recoverDarkGutter$hasIndependentIllustration(this$0, $horizontal, child) {
  if (!this$0.hasContent_373tjo_k$(child) || this$0.isSparseRow_wmoo6z_k$(child))
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = child.get_width_j0q4yl_k$() / 85 | 0;
  var dx = Math.max(1, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = child.get_height_e7t92o_k$() / 85 | 0;
  var dy = Math.max(1, b_0);
  var bright = 0;
  var dark = 0;
  var total = 0;
  var richStripes = 0;
  var stripes = 0;
  if ($horizontal) {
    var progression = step(until(child.left_1 + (child.get_width_j0q4yl_k$() / 8 | 0) | 0, child.right_1 - (child.get_width_j0q4yl_k$() / 8 | 0) | 0), dx);
    var inductionVariable = progression.first_1;
    var last = progression.last_1;
    var step_0 = progression.step_1;
    if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
      do {
        var x = inductionVariable;
        inductionVariable = inductionVariable + step_0 | 0;
        var inkAlong = 0;
        var progression_0 = step(until(child.top_1 + (child.get_height_e7t92o_k$() / 10 | 0) | 0, child.bottom_1 - (child.get_height_e7t92o_k$() / 10 | 0) | 0), dy);
        var inductionVariable_0 = progression_0.first_1;
        var last_0 = progression_0.last_1;
        var step_1 = progression_0.step_1;
        if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
          do {
            var y = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + step_1 | 0;
            var v = this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255;
            if (v < 130) {
              dark = dark + 1 | 0;
              inkAlong = inkAlong + 1 | 0;
            }
            if (v >= 190) {
              bright = bright + 1 | 0;
            }
            total = total + 1 | 0;
          }
           while (!(y === last_0));
        if (inkAlong >= 3) {
          richStripes = richStripes + 1 | 0;
        }
        stripes = stripes + 1 | 0;
      }
       while (!(x === last));
  } else {
    var progression_1 = step(until(child.top_1 + (child.get_height_e7t92o_k$() / 8 | 0) | 0, child.bottom_1 - (child.get_height_e7t92o_k$() / 8 | 0) | 0), dy);
    var inductionVariable_1 = progression_1.first_1;
    var last_1 = progression_1.last_1;
    var step_2 = progression_1.step_1;
    if (step_2 > 0 && inductionVariable_1 <= last_1 || (step_2 < 0 && last_1 <= inductionVariable_1))
      do {
        var y_0 = inductionVariable_1;
        inductionVariable_1 = inductionVariable_1 + step_2 | 0;
        var inkAlong_0 = 0;
        var progression_2 = step(until(child.left_1 + (child.get_width_j0q4yl_k$() / 10 | 0) | 0, child.right_1 - (child.get_width_j0q4yl_k$() / 10 | 0) | 0), dx);
        var inductionVariable_2 = progression_2.first_1;
        var last_2 = progression_2.last_1;
        var step_3 = progression_2.step_1;
        if (step_3 > 0 && inductionVariable_2 <= last_2 || (step_3 < 0 && last_2 <= inductionVariable_2))
          do {
            var x_0 = inductionVariable_2;
            inductionVariable_2 = inductionVariable_2 + step_3 | 0;
            var v_0 = this$0.gray_1[imul_0(y_0, this$0.width_1) + x_0 | 0] & 255;
            if (v_0 < 130) {
              dark = dark + 1 | 0;
              inkAlong_0 = inkAlong_0 + 1 | 0;
            }
            if (v_0 >= 190) {
              bright = bright + 1 | 0;
            }
            total = total + 1 | 0;
          }
           while (!(x_0 === last_2));
        if (inkAlong_0 >= 3) {
          richStripes = richStripes + 1 | 0;
        }
        stripes = stripes + 1 | 0;
      }
       while (!(y_0 === last_1));
  }
  return total > 0 && imul_0(dark, 100) >= imul_0(total, 12) && imul_0(bright, 100) >= imul_0(total, 15) && stripes > 0 && imul_0(richStripes, 100) >= imul_0(stripes, 55);
}
function recoverDarkGutter$finish(runStart, minBand, maxBand, bands, end) {
  var tmp;
  if (runStart._v >= 0) {
    var containsArg = end - runStart._v | 0;
    tmp = minBand <= containsArg ? containsArg <= maxBand : false;
  } else {
    tmp = false;
  }
  if (tmp) {
    // Inline function 'kotlin.collections.plusAssign' call
    var element = new PanelDetectionCore$Detector$recoverDarkGutter$Band(runStart._v, end);
    bands.add_utx5q5_k$(element);
  }
  runStart._v = -1;
}
function paleGrayRowSeam$illustratedAcross(this$0, r) {
  if (r.get_height_e7t92o_k$() < 24 || this$0.isSparseRow_wmoo6z_k$(r) || !this$0.hasContent_373tjo_k$(r))
    return false;
  var rows = listOf_0([r.top_1 + (r.get_height_e7t92o_k$() / 3 | 0) | 0, r.top_1 + (r.get_height_e7t92o_k$() / 2 | 0) | 0, r.bottom_1 - (r.get_height_e7t92o_k$() / 3 | 0) | 0]);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = r.get_width_j0q4yl_k$() / 200 | 0;
  var step_0 = Math.max(1, b);
  var richRows = 0;
  var _iterator__ex2g4s = rows.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var y = _iterator__ex2g4s.next_20eer_k$();
    var ink = 0;
    var samples = 0;
    var progression = step(until(r.left_1, r.right_1), step_0);
    var inductionVariable = progression.first_1;
    var last = progression.last_1;
    var step_1 = progression.step_1;
    if (step_1 > 0 && inductionVariable <= last || (step_1 < 0 && last <= inductionVariable))
      do {
        var x = inductionVariable;
        inductionVariable = inductionVariable + step_1 | 0;
        samples = samples + 1 | 0;
        if ((this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255) < 205) {
          ink = ink + 1 | 0;
        }
      }
       while (!(x === last));
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(ink);
    var tmp = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(samples);
    var tmp$ret$2 = multiply(this_1, fromInt(30));
    if (compare(tmp, tmp$ret$2) >= 0) {
      richRows = richRows + 1 | 0;
    }
  }
  return richRows >= 2;
}
function partitionRows$visit(rows, this$0, $allowPaleGrayRecovery, $allowDarkRecovery, region, depth) {
  if (depth >= 10 || rows.get_size_woubt6_k$() >= 32) {
    // Inline function 'kotlin.collections.plusAssign' call
    rows.add_utx5q5_k$(region);
    return Unit_instance;
  }
  var tmp0_elvis_lhs = partitionRows$visit$valid(region, this$0, bestGutter(this$0, region, true));
  var tmp1_elvis_lhs = tmp0_elvis_lhs == null ? partitionRows$visit$valid(region, this$0, thinLineGutter(this$0, region, true)) : tmp0_elvis_lhs;
  var regular = tmp1_elvis_lhs == null ? partitionRows$visit$valid(region, this$0, adaptiveGutter(this$0, region, true)) : tmp1_elvis_lhs;
  var pale = regular == null && $allowPaleGrayRecovery ? partitionRows$visit$valid(region, this$0, paleGrayRowSeam(this$0, region)) : null;
  var dark = regular == null && pale == null && $allowDarkRecovery ? partitionRows$visit$valid(region, this$0, this$0.recoverDarkGutter$default_5t34f1_k$(region, true)) : null;
  var tmp3_elvis_lhs = regular == null ? pale : regular;
  var axis = tmp3_elvis_lhs == null ? dark : tmp3_elvis_lhs;
  if (axis == null) {
    var tmp4_safe_receiver = this$0.trace_1;
    if (tmp4_safe_receiver == null)
      null;
    else
      tmp4_safe_receiver(new PanelDebugEvent('row-search', region, 'keep', 'no full-width horizontal gutter with content on both sides'));
    // Inline function 'kotlin.collections.plusAssign' call
    rows.add_utx5q5_k$(region);
    return Unit_instance;
  }
  var tmp5_safe_receiver = this$0.trace_1;
  if (tmp5_safe_receiver == null)
    null;
  else
    tmp5_safe_receiver(new PanelDebugEvent('row-search', region, 'split', !(regular == null) ? 'validated horizontal seam at y=' + axis : !(pale == null) ? 'recovered pale-gray horizontal seam at y=' + axis : 'recovered dark horizontal gutter at y=' + axis));
  var upper = region.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis);
  var lower = region.copy$default_3bk1ze_k$(VOID, axis);
  partitionRows$visit(rows, this$0, $allowPaleGrayRecovery, $allowDarkRecovery, upper, depth + 1 | 0);
  partitionRows$visit(rows, this$0, $allowPaleGrayRecovery, $allowDarkRecovery, lower, depth + 1 | 0);
}
function partitionRows$visit$valid($region, this$0, axis) {
  if (axis == null)
    return null;
  var upper = $region.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis);
  var lower = $region.copy$default_3bk1ze_k$(VOID, axis);
  // Inline function 'kotlin.takeIf' call
  var tmp;
  if (this$0.hasContent_373tjo_k$(upper) && this$0.hasContent_373tjo_k$(lower)) {
    tmp = axis;
  } else {
    tmp = null;
  }
  return tmp;
}
function partition$viable($region, this$0, horizontal, axis) {
  var first = horizontal ? $region.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis) : $region.copy$default_3bk1ze_k$(VOID, VOID, axis);
  var second = horizontal ? $region.copy$default_3bk1ze_k$(VOID, axis) : $region.copy$default_3bk1ze_k$(axis);
  return this$0.hasContent_373tjo_k$(first) && this$0.hasContent_373tjo_k$(second);
}
function partialVerticalGutter$darkness(top, bottom, this$0, x) {
  var dark = 0;
  var count = 0;
  var progression = step(until(top, bottom), 2);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      if ((this$0.gray_1[imul_0(y, this$0.width_1) + x | 0] & 255) < 235) {
        dark = dark + 1 | 0;
      }
      count = count + 1 | 0;
    }
     while (!(y === last));
  return count === 0 ? 100 : imul_0(dark, 100) / count | 0;
}
function thinLineGutter$darkPercent($horizontal, $r, this$0, step, axis, threshold) {
  var dark = 0;
  var total = 0;
  var cross = $horizontal ? $r.left_1 : $r.top_1;
  var limit = $horizontal ? $r.right_1 : $r.bottom_1;
  while (cross < limit) {
    var index = $horizontal ? imul_0(axis, this$0.width_1) + cross | 0 : imul_0(cross, this$0.width_1) + axis | 0;
    if ((this$0.gray_1[index] & 255) < threshold) {
      dark = dark + 1 | 0;
    }
    total = total + 1 | 0;
    cross = cross + step | 0;
  }
  var tmp = imul_0(dark, 100);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = total;
  return tmp / Math.max(1, b) | 0;
}
function bestGutter$darkCount($horizontal, $r, this$0, axis) {
  var dark = 0;
  if ($horizontal) {
    var inductionVariable = $r.left_1;
    var last = $r.right_1;
    if (inductionVariable < last)
      do {
        var x = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        if ((this$0.gray_1[imul_0(axis, this$0.width_1) + x | 0] & 255) < 220) {
          dark = dark + 1 | 0;
        }
      }
       while (inductionVariable < last);
  } else {
    var inductionVariable_0 = $r.top_1;
    var last_0 = $r.bottom_1;
    if (inductionVariable_0 < last_0)
      do {
        var y = inductionVariable_0;
        inductionVariable_0 = inductionVariable_0 + 1 | 0;
        if ((this$0.gray_1[imul_0(y, this$0.width_1) + axis | 0] & 255) < 220) {
          dark = dark + 1 | 0;
        }
      }
       while (inductionVariable_0 < last_0);
  }
  return dark;
}
function bestGutter$crossesStroke(origin, length, span, $horizontal, $r, this$0, axis) {
  if (axis <= origin || (axis + 1 | 0) >= (origin + length | 0))
    return true;
  var inductionVariable = 0;
  if (inductionVariable < span)
    do {
      var cross = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var position = $horizontal ? $r.left_1 + cross | 0 : $r.top_1 + cross | 0;
      if (bestGutter$crossesStroke$ink($horizontal, this$0, position, axis - 1 | 0) && bestGutter$crossesStroke$ink($horizontal, this$0, position, axis) && bestGutter$crossesStroke$ink($horizontal, this$0, position, axis + 1 | 0))
        return true;
    }
     while (inductionVariable < span);
  return false;
}
function bestGutter$crossesStroke$ink($horizontal, this$0, position, at) {
  return $horizontal ? (this$0.gray_1[imul_0(at, this$0.width_1) + position | 0] & 255) < 220 : (this$0.gray_1[imul_0(position, this$0.width_1) + at | 0] & 255) < 220;
}
function adaptiveGutterCandidate$inkRatio($horizontal, $r, this$0, step, axis) {
  var dark = 0;
  var total = 0;
  var cross = $horizontal ? $r.left_1 : $r.top_1;
  var limit = $horizontal ? $r.right_1 : $r.bottom_1;
  while (cross < limit) {
    var index = $horizontal ? imul_0(axis, this$0.width_1) + cross | 0 : imul_0(cross, this$0.width_1) + axis | 0;
    if ((this$0.gray_1[index] & 255) < 235) {
      dark = dark + 1 | 0;
    }
    total = total + 1 | 0;
    cross = cross + step | 0;
  }
  return total === 0 ? 100 : imul_0(dark, 100) / total | 0;
}
function PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap(start, end, axis) {
  this.start_1 = start;
  this.end_1 = end;
  this.axis_1 = axis;
}
protoOf(PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap).toString = function () {
  return 'Gap(start=' + this.start_1 + ', end=' + this.end_1 + ', axis=' + this.axis_1 + ')';
};
protoOf(PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap).hashCode = function () {
  var result = this.start_1;
  result = imul_0(result, 31) + this.end_1 | 0;
  result = imul_0(result, 31) + this.axis_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$Detector$alternateCleanVerticalSeams$Gap))
    return false;
  if (!(this.start_1 === other.start_1))
    return false;
  if (!(this.end_1 === other.end_1))
    return false;
  if (!(this.axis_1 === other.axis_1))
    return false;
  return true;
};
function PanelDetectionCore$Detector$alternateCleanVerticalSeams$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.end_1 - b.start_1 | 0;
  var tmp$ret$1 = a.end_1 - a.start_1 | 0;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$Detector$alternateCleanVerticalSeams$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.start_1;
      var tmp$ret$1 = b.start_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$Detector$retryRejectedRowColumns$slambda(this$0, $current, resultContinuation) {
  this.this$0__1 = this$0;
  this.$current_1 = $current;
  CoroutineImpl.call(this, resultContinuation);
}
protoOf(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda).invoke_pgsqqr_k$ = function ($this$sequence, $completion) {
  var tmp = this.create_rkcuc7_k$($this$sequence, $completion);
  tmp.result_1 = Unit_instance;
  tmp.exception_1 = null;
  return tmp.doResume_5yljmg_k$();
};
protoOf(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda).invoke_qns8j1_k$ = function (p1, $completion) {
  return this.invoke_pgsqqr_k$(p1 instanceof SequenceScope ? p1 : THROW_CCE(), $completion);
};
protoOf(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda).doResume_5yljmg_k$ = function () {
  var suspendResult = this.result_1;
  $sm: do
    try {
      var tmp = this.state_1;
      switch (tmp) {
        case 0:
          this.exceptionState_1 = 12;
          var clean = bestGutter(this.this$0__1, this.$current_1, false);
          if (!(clean == null)) {
            this.state_1 = 1;
            suspendResult = this.$this$sequence_1.yield_3xhcex_k$(clean, this);
            if (suspendResult === get_COROUTINE_SUSPENDED()) {
              return suspendResult;
            }
            continue $sm;
          } else {
            this.state_1 = 2;
            continue $sm;
          }

        case 1:
          this.state_1 = 2;
          continue $sm;
        case 2:
          this._iterator_0_yqohr0__1 = alternateCleanVerticalSeams(this.this$0__1, this.$current_1).iterator_jk1svi_k$();
          this.state_1 = 3;
          continue $sm;
        case 3:
          if (!this._iterator_0_yqohr0__1.hasNext_bitz1p_k$()) {
            this.state_1 = 5;
            continue $sm;
          }

          var alternate = this._iterator_0_yqohr0__1.next_20eer_k$();
          this.state_1 = 4;
          suspendResult = this.$this$sequence_1.yield_3xhcex_k$(alternate, this);
          if (suspendResult === get_COROUTINE_SUSPENDED()) {
            return suspendResult;
          }

          continue $sm;
        case 4:
          this.state_1 = 3;
          continue $sm;
        case 5:
          var thin = thinLineGutter(this.this$0__1, this.$current_1, false);
          if (!(thin == null)) {
            this.state_1 = 6;
            suspendResult = this.$this$sequence_1.yield_3xhcex_k$(thin, this);
            if (suspendResult === get_COROUTINE_SUSPENDED()) {
              return suspendResult;
            }
            continue $sm;
          } else {
            this.state_1 = 7;
            continue $sm;
          }

        case 6:
          this.state_1 = 7;
          continue $sm;
        case 7:
          var partial = partialVerticalGutter(this.this$0__1, this.$current_1);
          if (!(partial == null)) {
            this.state_1 = 8;
            suspendResult = this.$this$sequence_1.yield_3xhcex_k$(partial, this);
            if (suspendResult === get_COROUTINE_SUSPENDED()) {
              return suspendResult;
            }
            continue $sm;
          } else {
            this.state_1 = 9;
            continue $sm;
          }

        case 8:
          this.state_1 = 9;
          continue $sm;
        case 9:
          var adaptive = adaptiveGutter(this.this$0__1, this.$current_1, false);
          if (!(adaptive == null)) {
            this.state_1 = 10;
            suspendResult = this.$this$sequence_1.yield_3xhcex_k$(adaptive, this);
            if (suspendResult === get_COROUTINE_SUSPENDED()) {
              return suspendResult;
            }
            continue $sm;
          } else {
            this.state_1 = 11;
            continue $sm;
          }

        case 10:
          this.state_1 = 11;
          continue $sm;
        case 11:
          return Unit_instance;
        case 12:
          throw this.exception_1;
      }
    } catch ($p) {
      var e = $p;
      if (this.exceptionState_1 === 12) {
        throw e;
      } else {
        this.state_1 = this.exceptionState_1;
        this.exception_1 = e;
      }
    }
   while (true);
};
protoOf(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda).create_rkcuc7_k$ = function ($this$sequence, completion) {
  var i = new PanelDetectionCore$Detector$retryRejectedRowColumns$slambda(this.this$0__1, this.$current_1, completion);
  i.$this$sequence_1 = $this$sequence;
  return i;
};
function PanelDetectionCore$Detector$retryRejectedRowColumns$slambda_0(this$0, $current, resultContinuation) {
  var i = new PanelDetectionCore$Detector$retryRejectedRowColumns$slambda(this$0, $current, resultContinuation);
  var l = function ($this$sequence, $completion) {
    return i.invoke_pgsqqr_k$($this$sequence, $completion);
  };
  l.$arity = 1;
  return l;
}
function PanelDetectionCore$Detector$recoverSingleStackedColumn$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.left_1;
  var tmp$ret$1 = b.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$Detector$recoverDarkGutter$Band(start, end) {
  this.start_1 = start;
  this.end_1 = end;
}
protoOf(PanelDetectionCore$Detector$recoverDarkGutter$Band).toString = function () {
  return 'Band(start=' + this.start_1 + ', end=' + this.end_1 + ')';
};
protoOf(PanelDetectionCore$Detector$recoverDarkGutter$Band).hashCode = function () {
  var result = this.start_1;
  result = imul_0(result, 31) + this.end_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$Detector$recoverDarkGutter$Band).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$Detector$recoverDarkGutter$Band))
    return false;
  if (!(this.start_1 === other.start_1))
    return false;
  if (!(this.end_1 === other.end_1))
    return false;
  return true;
};
function PanelDetectionCore$Detector$recoverDarkGutter$lambda(it) {
  return it <= 70;
}
function PanelDetectionCore$Detector$recoverDarkGutter$lambda_0(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.end_1 - b.start_1 | 0;
  var tmp$ret$1 = a.end_1 - a.start_1 | 0;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$Detector$recoverDarkGutter$lambda_1(it) {
  return it >= 185;
}
function PanelDetectionCore$Detector$recoverDarkGutter$lambda_2(it) {
  return it >= 185;
}
function PanelDetectionCore$Detector$recoverDarkGutter$lambda_3(it) {
  return it < 135;
}
function PanelDetectionCore$Detector$recoverDarkGutter$lambda_4(it) {
  return it < 135;
}
function PanelDetectionCore$Detector$paleGrayRowSeam$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.second_1 - b.first_1 | 0;
  var tmp$ret$1 = a.second_1 - a.first_1 | 0;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$Detector$bestGutter$lambda($horizontal, $r, this$0) {
  return function (a, b) {
    // Inline function 'kotlin.comparisons.compareValuesBy' call
    var tmp = bestGutter$darkCount($horizontal, $r, this$0, a);
    var tmp$ret$1 = bestGutter$darkCount($horizontal, $r, this$0, b);
    return compareValues(tmp, tmp$ret$1);
  };
}
function PanelDetectionCore$Detector$bestGutter$lambda_0($this, $midpoint) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = abs_0(a - $midpoint | 0);
      var tmp$ret$1 = abs_0(b - $midpoint | 0);
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$Detector$alternateCleanVerticalSeams$finish$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.second_1;
  var tmp$ret$1 = b.second_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$Detector$alternateCleanVerticalSeams$finish$lambda_0($this, $midpoint) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = abs_0(a.first_1 - $midpoint | 0);
      var tmp$ret$1 = abs_0(b.first_1 - $midpoint | 0);
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function looksLikeTextDominantPage($this, width, height, gray) {
  if (height < 420 || width < 260)
    return false;
  var left = imul_0(width, 8) / 100 | 0;
  var right = imul_0(width, 92) / 100 | 0;
  var top = imul_0(height, 9) / 100 | 0;
  var bottom = imul_0(height, 94) / 100 | 0;
  var span = right - left | 0;
  if (span < 40)
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(height, 3) / 900 | 0;
  var shortMin = Math.max(2, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(height, 22) / 900 | 0;
  var shortMax = Math.max(12, b_0);
  var runStart = -1;
  var narrowBands = 0;
  var tallBands = 0;
  var inductionVariable = top;
  if (inductionVariable <= bottom)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var ink = 0;
      if (y < bottom) {
        var base = imul_0(y, width);
        var inductionVariable_0 = left;
        if (inductionVariable_0 < right)
          do {
            var x = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            if ((gray[base + x | 0] & 255) < 160) {
              ink = ink + 1 | 0;
            }
          }
           while (inductionVariable_0 < right);
      }
      var occupied = y < bottom && imul_0(ink, 1000) > imul_0(span, 35);
      if (occupied) {
        if (runStart < 0)
          runStart = y;
      } else if (runStart >= 0) {
        var length = y - runStart | 0;
        if (shortMin <= length ? length <= shortMax : false) {
          narrowBands = narrowBands + 1 | 0;
        } else if (length > shortMax) {
          tallBands = tallBands + 1 | 0;
        }
        if (tallBands > 2)
          return false;
        runStart = -1;
      }
    }
     while (!(y === bottom));
  return narrowBands >= 18 && tallBands <= 2;
}
function recoverSlantedHorizontalRails($this, width, height, gray) {
  var tmp;
  if (!(160 <= width ? width <= 1024 : false) || !(200 <= height ? height <= 1024 : false)) {
    tmp = true;
  } else {
    var tmp_0 = fromInt(height);
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(3));
    tmp = compare(tmp_0, tmp$ret$0) > 0;
  }
  if (tmp)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = width / 80 | 0;
  var xStep = Math.max(3, b);
  // Inline function 'kotlin.collections.mutableListOf' call
  var candidates = ArrayList_init_$Create$();
  var inductionVariable = -20;
  var last = getProgressionLastElement(-20, 20, 2);
  if (inductionVariable <= last)
    $l$loop: do {
      var tilt = inductionVariable;
      inductionVariable = inductionVariable + 2 | 0;
      if (abs_0(tilt) < 6)
        continue $l$loop;
      var nestedFirst = imul_0(height, 18) / 100 | 0;
      var nestedLast = imul_0(height, 82) / 100 | 0;
      var inductionVariable_0 = nestedFirst;
      var last_0 = getProgressionLastElement(nestedFirst, nestedLast, 4);
      if (inductionVariable_0 <= last_0)
        $l$loop_2: do {
          var center = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 4 | 0;
          var travel = (imul_0(width, abs_0(tilt)) + 199 | 0) / 200 | 0;
          if ((center - travel | 0) < (imul_0(height, 14) / 100 | 0) || (center + travel | 0) > (imul_0(height, 86) / 100 | 0))
            continue $l$loop_2;
          var dark = 0;
          var paperBefore = 0;
          var paperAfter = 0;
          var samples = 0;
          var progression = step(until(8, width - 8 | 0), xStep);
          var inductionVariable_1 = progression.first_1;
          var last_1 = progression.last_1;
          var step_0 = progression.step_1;
          if (step_0 > 0 && inductionVariable_1 <= last_1 || (step_0 < 0 && last_1 <= inductionVariable_1))
            $l$loop_1: do {
              var x = inductionVariable_1;
              inductionVariable_1 = inductionVariable_1 + step_0 | 0;
              var y = center + (imul_0(x - (width / 2 | 0) | 0, tilt) / 100 | 0) | 0;
              if ((y - 10 | 0) <= 0 || (y + 10 | 0) >= height)
                continue $l$loop_1;
              var tmp0 = numberRangeToNumber(-3, 3);
              var tmp$ret$3;
              $l$block_0: {
                // Inline function 'kotlin.collections.any' call
                var tmp_1;
                if (isInterface(tmp0, Collection)) {
                  tmp_1 = tmp0.isEmpty_y1axqb_k$();
                } else {
                  tmp_1 = false;
                }
                if (tmp_1) {
                  tmp$ret$3 = false;
                  break $l$block_0;
                }
                var inductionVariable_2 = tmp0.first_1;
                var last_2 = tmp0.last_1;
                if (inductionVariable_2 <= last_2)
                  do {
                    var element = inductionVariable_2;
                    inductionVariable_2 = inductionVariable_2 + 1 | 0;
                    var it = element;
                    if (recoverSlantedHorizontalRails$value(gray, width, x, y + it | 0) < 115) {
                      tmp$ret$3 = true;
                      break $l$block_0;
                    }
                  }
                   while (!(element === last_2));
                tmp$ret$3 = false;
              }
              if (tmp$ret$3) {
                dark = dark + 1 | 0;
              }
              if (recoverSlantedHorizontalRails$value(gray, width, x, y - 9 | 0) > 242) {
                paperBefore = paperBefore + 1 | 0;
              }
              if (recoverSlantedHorizontalRails$value(gray, width, x, y + 9 | 0) > 242) {
                paperAfter = paperAfter + 1 | 0;
              }
              samples = samples + 1 | 0;
            }
             while (!(x === last_1));
          if (samples < 25 || imul_0(dark, 100) < imul_0(samples, 90) || imul_0(paperBefore, 100) < imul_0(samples, 85) || imul_0(paperAfter, 100) < imul_0(samples, 85))
            continue $l$loop_2;
          var tmp_2 = imul_0(dark, 100) / samples | 0;
          var tmp0_0 = paperBefore;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_0 = paperAfter;
          var tmp$ret$5 = Math.min(tmp0_0, b_0);
          // Inline function 'kotlin.collections.plusAssign' call
          var element_0 = new PanelDetectionCore$recoverSlantedHorizontalRails$Rail(width, center, tilt, tmp_2 + (imul_0(tmp$ret$5, 100) / samples | 0) | 0);
          candidates.add_utx5q5_k$(element_0);
        }
         while (!(center === last_0));
    }
     while (!(tilt === last));
  if (candidates.isEmpty_y1axqb_k$())
    return null;
  // Inline function 'kotlin.collections.mutableListOf' call
  var selected = ArrayList_init_$Create$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = height / 12 | 0;
  var minSeparation = Math.max(35, b_1);
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp_3 = PanelDetectionCore$recoverSlantedHorizontalRails$lambda;
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_1 = new sam$kotlin_Comparator$0_10(tmp_3);
  var tmp_4 = PanelDetectionCore$recoverSlantedHorizontalRails$lambda_0(this_1);
  var tmp$ret$10 = new sam$kotlin_Comparator$0_10(tmp_4);
  var _iterator__ex2g4s = sortedWith(candidates, tmp$ret$10).iterator_jk1svi_k$();
  $l$loop_3: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var c = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$11;
    $l$block_2: {
      // Inline function 'kotlin.collections.none' call
      var tmp_5;
      if (isInterface(selected, Collection)) {
        tmp_5 = selected.isEmpty_y1axqb_k$();
      } else {
        tmp_5 = false;
      }
      if (tmp_5) {
        tmp$ret$11 = true;
        break $l$block_2;
      }
      var _iterator__ex2g4s_0 = selected.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var element_1 = _iterator__ex2g4s_0.next_20eer_k$();
        if (abs_0(element_1.center_1 - c.center_1 | 0) <= minSeparation) {
          tmp$ret$11 = false;
          break $l$block_2;
        }
      }
      tmp$ret$11 = true;
    }
    if (tmp$ret$11) {
      selected.add_utx5q5_k$(c);
    }
    if (selected.get_size_woubt6_k$() >= 5)
      break $l$loop_3;
  }
  // Inline function 'kotlin.collections.sortBy' call
  if (selected.get_size_woubt6_k$() > 1) {
    // Inline function 'kotlin.comparisons.compareBy' call
    var tmp_6 = PanelDetectionCore$recoverSlantedHorizontalRails$lambda_1;
    var tmp$ret$13 = new sam$kotlin_Comparator$0_10(tmp_6);
    sortWith_0(selected, tmp$ret$13);
  }
  if (selected.isEmpty_y1axqb_k$())
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = height / 50 | 0;
  var guard = Math.max(8, b_2);
  var innerTop = 0;
  var _iterator__ex2g4s_1 = selected.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
    var rail = _iterator__ex2g4s_1.next_20eer_k$();
    var innerBottom = (rail.center_1 - rail.get_halfTravel_qr3f4a_k$() | 0) - guard | 0;
    if (!recoverSlantedHorizontalRails$illustrated(height, width, gray, innerTop, innerBottom))
      return null;
    innerTop = (rail.center_1 + rail.get_halfTravel_qr3f4a_k$() | 0) + guard | 0;
  }
  if (!recoverSlantedHorizontalRails$illustrated(height, width, gray, innerTop, height))
    return null;
  // Inline function 'kotlin.collections.mutableListOf' call
  var result = ArrayList_init_$Create$();
  var top = 0;
  var _iterator__ex2g4s_2 = selected.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
    var rail_0 = _iterator__ex2g4s_2.next_20eer_k$();
    var lower = coerceAtMost_0((rail_0.center_1 + rail_0.get_halfTravel_qr3f4a_k$() | 0) + guard | 0, height);
    // Inline function 'kotlin.collections.plusAssign' call
    var element_2 = new PageRegion(0, top, width, lower);
    result.add_utx5q5_k$(element_2);
    top = coerceAtLeast((rail_0.center_1 - rail_0.get_halfTravel_qr3f4a_k$() | 0) - guard | 0, 0);
  }
  // Inline function 'kotlin.collections.plusAssign' call
  var element_3 = new PageRegion(0, top, width, height);
  result.add_utx5q5_k$(element_3);
  var tmp_7;
  var tmp_8;
  var tmp_9;
  var containsArg = result.get_size_woubt6_k$();
  if (2 <= containsArg ? containsArg <= 6 : false) {
    var tmp$ret$19;
    $l$block_4: {
      // Inline function 'kotlin.collections.all' call
      var tmp_10;
      if (isInterface(result, Collection)) {
        tmp_10 = result.isEmpty_y1axqb_k$();
      } else {
        tmp_10 = false;
      }
      if (tmp_10) {
        tmp$ret$19 = true;
        break $l$block_4;
      }
      var _iterator__ex2g4s_3 = result.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
        var element_4 = _iterator__ex2g4s_3.next_20eer_k$();
        if (!(element_4.get_width_j0q4yl_k$() > 0 && element_4.get_height_e7t92o_k$() > (height / 10 | 0))) {
          tmp$ret$19 = false;
          break $l$block_4;
        }
      }
      tmp$ret$19 = true;
    }
    tmp_9 = tmp$ret$19;
  } else {
    tmp_9 = false;
  }
  if (tmp_9) {
    var tmp0_1 = zipWithNext(result);
    var tmp$ret$21;
    $l$block_6: {
      // Inline function 'kotlin.collections.all' call
      var tmp_11;
      if (isInterface(tmp0_1, Collection)) {
        tmp_11 = tmp0_1.isEmpty_y1axqb_k$();
      } else {
        tmp_11 = false;
      }
      if (tmp_11) {
        tmp$ret$21 = true;
        break $l$block_6;
      }
      var _iterator__ex2g4s_4 = tmp0_1.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
        var element_5 = _iterator__ex2g4s_4.next_20eer_k$();
        var a = element_5.component1_7eebsc_k$();
        var b_3 = element_5.component2_7eebsb_k$();
        if (!(b_3.top_1 < a.bottom_1)) {
          tmp$ret$21 = false;
          break $l$block_6;
        }
      }
      tmp$ret$21 = true;
    }
    tmp_8 = tmp$ret$21;
  } else {
    tmp_8 = false;
  }
  if (tmp_8) {
    tmp_7 = result;
  } else {
    tmp_7 = null;
  }
  return tmp_7;
}
function recoverSlantedPaleGutter($this, width, height, grayscale, rightToLeft) {
  var tmp;
  if (!(160 <= width ? width <= 1024 : false) || !(120 <= height ? height <= 1024 : false)) {
    tmp = true;
  } else {
    var tmp_0 = fromInt(height);
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(3));
    tmp = compare(tmp_0, tmp$ret$0) > 0;
  }
  if (tmp)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = width / 12 | 0;
  var minTravel = Math.max(14, b);
  var maxTravel = width / 5 | 0;
  if (minTravel > maxTravel)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = width / 25 | 0;
  var margin = Math.max(6, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = width / 25 | 0;
  var edgeOffset = Math.max(10, b_1);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = width / 90 | 0;
  var centerStep = Math.max(2, b_2);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_3 = width / 90 | 0;
  var travelStep = Math.max(2, b_3);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_4 = height / 260 | 0;
  var yStep = Math.max(1, b_4);
  var best = null;
  var requiredRows = ((height + yStep | 0) - 1 | 0) / yStep | 0;
  var nestedFirst = -maxTravel | 0;
  if (travelStep <= 0)
    THROW_IAE('Step must be positive, was: ' + travelStep + '.');
  var inductionVariable = nestedFirst;
  var last = getProgressionLastElement(nestedFirst, maxTravel, travelStep);
  if (inductionVariable <= last)
    $l$loop: do {
      var travel = inductionVariable;
      inductionVariable = inductionVariable + travelStep | 0;
      if (abs_0(travel) < minTravel)
        continue $l$loop;
      var nestedFirst_0 = imul_0(width, 30) / 100 | 0;
      var nestedLast = imul_0(width, 70) / 100 | 0;
      if (centerStep <= 0)
        THROW_IAE('Step must be positive, was: ' + centerStep + '.');
      var inductionVariable_0 = nestedFirst_0;
      var last_0 = getProgressionLastElement(nestedFirst_0, nestedLast, centerStep);
      if (inductionVariable_0 <= last_0)
        $l$loop_3: do {
          var center = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + centerStep | 0;
          var top = center - (travel / 2 | 0) | 0;
          var bottom = top + travel | 0;
          var tmp_1;
          // Inline function 'kotlin.comparisons.minOf' call
          if (Math.min(top, bottom) < (width / 5 | 0)) {
            tmp_1 = true;
          } else {
            // Inline function 'kotlin.comparisons.maxOf' call
            tmp_1 = Math.max(top, bottom) > (imul_0(width, 4) / 5 | 0);
          }
          if (tmp_1)
            continue $l$loop_3;
          var adjacent = 0;
          var checked = 0;
          var safe = true;
          var progression = step(until(0, height), yStep);
          var inductionVariable_1 = progression.first_1;
          var last_1 = progression.last_1;
          var step_0 = progression.step_1;
          if (step_0 > 0 && inductionVariable_1 <= last_1 || (step_0 < 0 && last_1 <= inductionVariable_1))
            $l$loop_1: do {
              var y = inductionVariable_1;
              inductionVariable_1 = inductionVariable_1 + step_0 | 0;
              var tmp0 = fromInt(travel);
              // Inline function 'kotlin.Long.times' call
              var other = y;
              var tmp0_0 = multiply(tmp0, fromInt(other));
              // Inline function 'kotlin.Long.div' call
              var other_0 = height - 1 | 0;
              var tmp$ret$10 = divide(tmp0_0, fromInt(other_0));
              var x = top + convertToInt(tmp$ret$10) | 0;
              var tmp_2;
              if ((x - edgeOffset | 0) < margin || (x + edgeOffset | 0) >= (width - margin | 0)) {
                tmp_2 = true;
              } else {
                var tmp0_1 = numberRangeToNumber(x - 2 | 0, x + 2 | 0);
                var tmp$ret$11;
                $l$block_0: {
                  // Inline function 'kotlin.collections.any' call
                  var tmp_3;
                  if (isInterface(tmp0_1, Collection)) {
                    tmp_3 = tmp0_1.isEmpty_y1axqb_k$();
                  } else {
                    tmp_3 = false;
                  }
                  if (tmp_3) {
                    tmp$ret$11 = false;
                    break $l$block_0;
                  }
                  var inductionVariable_2 = tmp0_1.first_1;
                  var last_2 = tmp0_1.last_1;
                  if (inductionVariable_2 <= last_2)
                    do {
                      var element = inductionVariable_2;
                      inductionVariable_2 = inductionVariable_2 + 1 | 0;
                      var it = element;
                      if (recoverSlantedPaleGutter$brightness(grayscale, width, it, y) < 240) {
                        tmp$ret$11 = true;
                        break $l$block_0;
                      }
                    }
                     while (!(element === last_2));
                  tmp$ret$11 = false;
                }
                tmp_2 = tmp$ret$11;
              }
              if (tmp_2) {
                safe = false;
                break $l$loop_1;
              }
              var left = recoverSlantedPaleGutter$brightness(grayscale, width, x - edgeOffset | 0, y) < 215;
              var right = recoverSlantedPaleGutter$brightness(grayscale, width, x + edgeOffset | 0, y) < 215;
              if (left && right) {
                adjacent = adjacent + 1 | 0;
              }
              checked = checked + 1 | 0;
            }
             while (!(y === last_1));
          if (!safe || !(checked === requiredRows) || imul_0(adjacent, 100) < imul_0(checked, 80))
            continue $l$loop_3;
          var leftArtRows = 0;
          var rightArtRows = 0;
          var progression_0 = step(until(0, height), yStep);
          var inductionVariable_3 = progression_0.first_1;
          var last_3 = progression_0.last_1;
          var step_1 = progression_0.step_1;
          if (step_1 > 0 && inductionVariable_3 <= last_3 || (step_1 < 0 && last_3 <= inductionVariable_3))
            do {
              var y_0 = inductionVariable_3;
              inductionVariable_3 = inductionVariable_3 + step_1 | 0;
              var tmp0_2 = fromInt(travel);
              // Inline function 'kotlin.Long.times' call
              var other_1 = y_0;
              var tmp0_3 = multiply(tmp0_2, fromInt(other_1));
              // Inline function 'kotlin.Long.div' call
              var other_2 = height - 1 | 0;
              var tmp$ret$14 = divide(tmp0_3, fromInt(other_2));
              var x_0 = top + convertToInt(tmp$ret$14) | 0;
              var leftInk = 0;
              var rightInk = 0;
              var tmp_4 = until(margin, x_0 - edgeOffset | 0);
              // Inline function 'kotlin.comparisons.maxOf' call
              var b_5 = width / 90 | 0;
              var tmp$ret$15 = Math.max(1, b_5);
              var progression_1 = step(tmp_4, tmp$ret$15);
              var inductionVariable_4 = progression_1.first_1;
              var last_4 = progression_1.last_1;
              var step_2 = progression_1.step_1;
              if (step_2 > 0 && inductionVariable_4 <= last_4 || (step_2 < 0 && last_4 <= inductionVariable_4))
                do {
                  var col = inductionVariable_4;
                  inductionVariable_4 = inductionVariable_4 + step_2 | 0;
                  if (recoverSlantedPaleGutter$brightness(grayscale, width, col, y_0) < 200) {
                    leftInk = leftInk + 1 | 0;
                  }
                }
                 while (!(col === last_4));
              var tmp_5 = until((x_0 + edgeOffset | 0) + 1 | 0, width - margin | 0);
              // Inline function 'kotlin.comparisons.maxOf' call
              var b_6 = width / 90 | 0;
              var tmp$ret$16 = Math.max(1, b_6);
              var progression_2 = step(tmp_5, tmp$ret$16);
              var inductionVariable_5 = progression_2.first_1;
              var last_5 = progression_2.last_1;
              var step_3 = progression_2.step_1;
              if (step_3 > 0 && inductionVariable_5 <= last_5 || (step_3 < 0 && last_5 <= inductionVariable_5))
                do {
                  var col_0 = inductionVariable_5;
                  inductionVariable_5 = inductionVariable_5 + step_3 | 0;
                  if (recoverSlantedPaleGutter$brightness(grayscale, width, col_0, y_0) < 200) {
                    rightInk = rightInk + 1 | 0;
                  }
                }
                 while (!(col_0 === last_5));
              if (leftInk >= 4) {
                leftArtRows = leftArtRows + 1 | 0;
              }
              if (rightInk >= 4) {
                rightArtRows = rightArtRows + 1 | 0;
              }
            }
             while (!(y_0 === last_3));
          if (imul_0(leftArtRows, 100) < imul_0(requiredRows, 65) || imul_0(rightArtRows, 100) < imul_0(requiredRows, 65))
            continue $l$loop_3;
          if (best == null || adjacent > best.adjacentRows_1)
            best = new PanelDetectionCore$recoverSlantedPaleGutter$Candidate(top, bottom, adjacent);
        }
         while (!(center === last_0));
    }
     while (!(travel === last));
  var tmp0_elvis_lhs = best;
  var tmp_6;
  if (tmp0_elvis_lhs == null) {
    return null;
  } else {
    tmp_6 = tmp0_elvis_lhs;
  }
  var chosen = tmp_6;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_7 = width / 60 | 0;
  var padding = Math.max(4, b_7);
  var tmp0_4 = chosen.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_8 = chosen.bottom_1;
  var tmp$ret$18 = Math.max(tmp0_4, b_8);
  var leftEnd = coerceAtMost_0((tmp$ret$18 + edgeOffset | 0) + padding | 0, width);
  var tmp0_5 = chosen.top_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_9 = chosen.bottom_1;
  var tmp$ret$19 = Math.min(tmp0_5, b_9);
  var rightStart = coerceAtLeast((tmp$ret$19 - edgeOffset | 0) - padding | 0, 0);
  if (leftEnd < (width / 3 | 0) || rightStart > (imul_0(width, 2) / 3 | 0) || rightStart >= leftEnd)
    return null;
  var left_0 = new PageRegion(0, 0, leftEnd, height);
  var right_0 = new PageRegion(rightStart, 0, width, height);
  return rightToLeft ? listOf_0([right_0, left_0]) : listOf_0([left_0, right_0]);
}
function coversRegion($this, regions, parent) {
  // Inline function 'kotlin.collections.sumOf' call
  var sum = new Long(0, 0);
  var _iterator__ex2g4s = regions.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var tmp = sum;
    var tmp0 = fromInt(element.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.times' call
    var other = element.get_height_e7t92o_k$();
    var tmp$ret$1 = multiply(tmp0, fromInt(other));
    sum = add(tmp, tmp$ret$1);
  }
  var area = sum;
  var tmp0_0 = fromInt(parent.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other_0 = parent.get_height_e7t92o_k$();
  var tmp$ret$3 = multiply(tmp0_0, fromInt(other_0));
  if (!equalsLong(area, tmp$ret$3))
    return false;
  var tmp_0;
  var tmp$ret$4;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp_1;
    if (isInterface(regions, Collection)) {
      tmp_1 = regions.isEmpty_y1axqb_k$();
    } else {
      tmp_1 = false;
    }
    if (tmp_1) {
      tmp$ret$4 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s_0 = regions.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
      if (!(element_0.left_1 >= parent.left_1 && element_0.top_1 >= parent.top_1 && element_0.right_1 <= parent.right_1 && element_0.bottom_1 <= parent.bottom_1)) {
        tmp$ret$4 = false;
        break $l$block_0;
      }
    }
    tmp$ret$4 = true;
  }
  if (tmp$ret$4) {
    var tmp0_1 = get_indices(regions);
    var tmp$ret$6;
    $l$block_4: {
      // Inline function 'kotlin.collections.all' call
      var tmp_2;
      if (isInterface(tmp0_1, Collection)) {
        tmp_2 = tmp0_1.isEmpty_y1axqb_k$();
      } else {
        tmp_2 = false;
      }
      if (tmp_2) {
        tmp$ret$6 = true;
        break $l$block_4;
      }
      var inductionVariable = tmp0_1.first_1;
      var last = tmp0_1.last_1;
      if (inductionVariable <= last)
        do {
          var element_1 = inductionVariable;
          inductionVariable = inductionVariable + 1 | 0;
          var i = element_1;
          var tmp0_2 = until(i + 1 | 0, regions.get_size_woubt6_k$());
          var tmp$ret$7;
          $l$block_3: {
            // Inline function 'kotlin.collections.all' call
            var tmp_3;
            if (isInterface(tmp0_2, Collection)) {
              tmp_3 = tmp0_2.isEmpty_y1axqb_k$();
            } else {
              tmp_3 = false;
            }
            if (tmp_3) {
              tmp$ret$7 = true;
              break $l$block_3;
            }
            var inductionVariable_0 = tmp0_2.first_1;
            var last_0 = tmp0_2.last_1;
            if (inductionVariable_0 <= last_0)
              do {
                var element_2 = inductionVariable_0;
                inductionVariable_0 = inductionVariable_0 + 1 | 0;
                var j = element_2;
                var a = regions.get_c1px32_k$(i);
                var b = regions.get_c1px32_k$(j);
                var tmp_4;
                var tmp0_3 = a.right_1;
                // Inline function 'kotlin.comparisons.minOf' call
                var b_0 = b.right_1;
                var tmp_5 = Math.min(tmp0_3, b_0);
                var tmp0_4 = a.left_1;
                // Inline function 'kotlin.comparisons.maxOf' call
                var b_1 = b.left_1;
                if (tmp_5 <= Math.max(tmp0_4, b_1)) {
                  tmp_4 = true;
                } else {
                  var tmp0_5 = a.bottom_1;
                  // Inline function 'kotlin.comparisons.minOf' call
                  var b_2 = b.bottom_1;
                  var tmp_6 = Math.min(tmp0_5, b_2);
                  var tmp0_6 = a.top_1;
                  // Inline function 'kotlin.comparisons.maxOf' call
                  var b_3 = b.top_1;
                  tmp_4 = tmp_6 <= Math.max(tmp0_6, b_3);
                }
                if (!tmp_4) {
                  tmp$ret$7 = false;
                  break $l$block_3;
                }
              }
               while (!(element_2 === last_0));
            tmp$ret$7 = true;
          }
          if (!tmp$ret$7) {
            tmp$ret$6 = false;
            break $l$block_4;
          }
        }
         while (!(element_1 === last));
      tmp$ret$6 = true;
    }
    tmp_0 = tmp$ret$6;
  } else {
    tmp_0 = false;
  }
  return tmp_0;
}
function coversEntirePage($this, regions, width, height) {
  // Inline function 'kotlin.collections.sumOf' call
  var sum = new Long(0, 0);
  var _iterator__ex2g4s = regions.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var tmp = sum;
    var tmp0 = fromInt(element.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.times' call
    var other = element.get_height_e7t92o_k$();
    var tmp$ret$1 = multiply(tmp0, fromInt(other));
    sum = add(tmp, tmp$ret$1);
  }
  var area = sum;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(width);
  var tmp$ret$3 = multiply(this_0, fromInt(height));
  if (!equalsLong(area, tmp$ret$3))
    return false;
  var tmp_0;
  var tmp$ret$4;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp_1;
    if (isInterface(regions, Collection)) {
      tmp_1 = regions.isEmpty_y1axqb_k$();
    } else {
      tmp_1 = false;
    }
    if (tmp_1) {
      tmp$ret$4 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s_0 = regions.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
      if (!(element_0.left_1 >= 0 && element_0.top_1 >= 0 && element_0.right_1 <= width && element_0.bottom_1 <= height)) {
        tmp$ret$4 = false;
        break $l$block_0;
      }
    }
    tmp$ret$4 = true;
  }
  if (tmp$ret$4) {
    var tmp0_0 = get_indices(regions);
    var tmp$ret$6;
    $l$block_4: {
      // Inline function 'kotlin.collections.all' call
      var tmp_2;
      if (isInterface(tmp0_0, Collection)) {
        tmp_2 = tmp0_0.isEmpty_y1axqb_k$();
      } else {
        tmp_2 = false;
      }
      if (tmp_2) {
        tmp$ret$6 = true;
        break $l$block_4;
      }
      var inductionVariable = tmp0_0.first_1;
      var last = tmp0_0.last_1;
      if (inductionVariable <= last)
        do {
          var element_1 = inductionVariable;
          inductionVariable = inductionVariable + 1 | 0;
          var i = element_1;
          var tmp0_1 = until(i + 1 | 0, regions.get_size_woubt6_k$());
          var tmp$ret$7;
          $l$block_3: {
            // Inline function 'kotlin.collections.all' call
            var tmp_3;
            if (isInterface(tmp0_1, Collection)) {
              tmp_3 = tmp0_1.isEmpty_y1axqb_k$();
            } else {
              tmp_3 = false;
            }
            if (tmp_3) {
              tmp$ret$7 = true;
              break $l$block_3;
            }
            var inductionVariable_0 = tmp0_1.first_1;
            var last_0 = tmp0_1.last_1;
            if (inductionVariable_0 <= last_0)
              do {
                var element_2 = inductionVariable_0;
                inductionVariable_0 = inductionVariable_0 + 1 | 0;
                var j = element_2;
                var a = regions.get_c1px32_k$(i);
                var b = regions.get_c1px32_k$(j);
                var tmp_4;
                var tmp0_2 = a.right_1;
                // Inline function 'kotlin.comparisons.minOf' call
                var b_0 = b.right_1;
                var tmp_5 = Math.min(tmp0_2, b_0);
                var tmp0_3 = a.left_1;
                // Inline function 'kotlin.comparisons.maxOf' call
                var b_1 = b.left_1;
                if (tmp_5 <= Math.max(tmp0_3, b_1)) {
                  tmp_4 = true;
                } else {
                  var tmp0_4 = a.bottom_1;
                  // Inline function 'kotlin.comparisons.minOf' call
                  var b_2 = b.bottom_1;
                  var tmp_6 = Math.min(tmp0_4, b_2);
                  var tmp0_5 = a.top_1;
                  // Inline function 'kotlin.comparisons.maxOf' call
                  var b_3 = b.top_1;
                  tmp_4 = tmp_6 <= Math.max(tmp0_5, b_3);
                }
                if (!tmp_4) {
                  tmp$ret$7 = false;
                  break $l$block_3;
                }
              }
               while (!(element_2 === last_0));
            tmp$ret$7 = true;
          }
          if (!tmp$ret$7) {
            tmp$ret$6 = false;
            break $l$block_4;
          }
        }
         while (!(element_1 === last));
      tmp$ret$6 = true;
    }
    tmp_0 = tmp$ret$6;
  } else {
    tmp_0 = false;
  }
  return tmp_0;
}
function Detector(width, height, gray, trace) {
  trace = trace === VOID ? null : trace;
  this.width_1 = width;
  this.height_1 = height;
  this.gray_1 = gray;
  this.trace_1 = trace;
  this.leaves_1 = 0;
  this.invalid_1 = false;
}
protoOf(Detector).isSparseRow_wmoo6z_k$ = function (row) {
  var tmp0 = row.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = row.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = Math.min(tmp0, b) / 160 | 0;
  var step_0 = Math.max(1, b_0);
  var ink = 0;
  var samples = 0;
  var progression = step(until(row.top_1, row.bottom_1), step_0);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_1 = progression.step_1;
  if (step_1 > 0 && inductionVariable <= last || (step_1 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_1 | 0;
      var progression_0 = step(until(row.left_1, row.right_1), step_0);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_2 = progression_0.step_1;
      if (step_2 > 0 && inductionVariable_0 <= last_0 || (step_2 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_2 | 0;
          samples = samples + 1 | 0;
          if ((this.gray_1[imul_0(y, this.width_1) + x | 0] & 255) < 220) {
            ink = ink + 1 | 0;
          }
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  var tmp;
  if (samples > 0) {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(ink);
    var tmp_0 = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(samples);
    var tmp$ret$3 = multiply(this_1, fromInt(3));
    tmp = compare(tmp_0, tmp$ret$3) < 0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(Detector).isShallowUnframedTier_ee705t_k$ = function (row) {
  var tmp;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(row.get_height_e7t92o_k$());
  var tmp_0 = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(this.height_1);
  var tmp$ret$1 = multiply(this_1, fromInt(9));
  if (compare(tmp_0, tmp$ret$1) > 0) {
    tmp = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(row.get_height_e7t92o_k$());
    var tmp_1 = multiply(this_2, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(row.get_width_j0q4yl_k$());
    var tmp$ret$3 = multiply(this_3, fromInt(14));
    tmp = compare(tmp_1, tmp$ret$3) > 0;
  }
  if (tmp)
    return false;
  // Inline function 'kotlin.comparisons.minOf' call
  var b = row.get_height_e7t92o_k$() / 8 | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = Math.min(8, b);
  var edge = Math.max(2, b_0);
  var tmp0 = row.bottom_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_1 = row.top_1 + edge | 0;
  var tmp$ret$6 = Math.min(tmp0, b_1);
  var topRail = isShallowUnframedTier$hasFrameRail(row, this, row.top_1, tmp$ret$6);
  var tmp0_0 = row.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = row.bottom_1 - edge | 0;
  var tmp$ret$7 = Math.max(tmp0_0, b_2);
  var bottomRail = isShallowUnframedTier$hasFrameRail(row, this, tmp$ret$7, row.bottom_1);
  return !(topRail && bottomRail);
};
protoOf(Detector).isLowInkFooter_8lar0s_k$ = function (row) {
  var ink = 0;
  var inductionVariable = row.top_1;
  var last = row.bottom_1;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = row.left_1;
      var last_0 = row.right_1;
      if (inductionVariable_0 < last_0)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if ((this.gray_1[imul_0(y, this.width_1) + x | 0] & 255) < 220) {
            ink = ink + 1 | 0;
          }
        }
         while (inductionVariable_0 < last_0);
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(ink);
  var tmp = multiply(this_0, fromInt(100));
  var tmp0 = fromInt(row.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other = row.get_height_e7t92o_k$();
  // Inline function 'kotlin.Long.times' call
  var this_1 = multiply(tmp0, fromInt(other));
  var tmp$ret$2 = multiply(this_1, fromInt(12));
  return compare(tmp, tmp$ret$2) < 0;
};
protoOf(Detector).isVerySparseRuledTail_fuaqgd_k$ = function (row) {
  var tmp;
  var tmp_0;
  if (row.get_height_e7t92o_k$() < 8) {
    tmp_0 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(row.get_height_e7t92o_k$());
    var tmp_1 = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(this.height_1);
    var tmp$ret$1 = multiply(this_1, fromInt(18));
    tmp_0 = compare(tmp_1, tmp$ret$1) > 0;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(row.get_height_e7t92o_k$());
    var tmp_2 = multiply(this_2, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(row.get_width_j0q4yl_k$());
    var tmp$ret$3 = multiply(this_3, fromInt(32));
    tmp = compare(tmp_2, tmp$ret$3) > 0;
  }
  if (tmp)
    return false;
  var columnRuns = new Int32Array(row.get_width_j0q4yl_k$());
  var longestHorizontal = 0;
  var longestVertical = 0;
  var ink = new Long(0, 0);
  var tmp0 = fromInt(row.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other = row.get_height_e7t92o_k$();
  var area = multiply(tmp0, fromInt(other));
  var inductionVariable = row.top_1;
  var last = row.bottom_1;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var horizontalRun = 0;
      var inductionVariable_0 = row.left_1;
      var last_0 = row.right_1;
      if (inductionVariable_0 < last_0)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if ((this.gray_1[imul_0(y, this.width_1) + x | 0] & 255) < 220) {
            var _unary__edvuaz = ink;
            ink = add(_unary__edvuaz, get_ONE());
            // Inline function 'kotlin.Long.times' call
            var this_4 = ink;
            var tmp_3 = multiply(this_4, fromInt(100));
            // Inline function 'kotlin.Long.times' call
            var tmp$ret$6 = multiply(area, fromInt(3));
            if (compare(tmp_3, tmp$ret$6) >= 0)
              return false;
            horizontalRun = horizontalRun + 1 | 0;
            var tmp0_0 = longestHorizontal;
            // Inline function 'kotlin.comparisons.maxOf' call
            var b = horizontalRun;
            longestHorizontal = Math.max(tmp0_0, b);
            var column = x - row.left_1 | 0;
            columnRuns[column] = columnRuns[column] + 1 | 0;
            var tmp0_1 = longestVertical;
            // Inline function 'kotlin.comparisons.maxOf' call
            var b_0 = columnRuns[column];
            longestVertical = Math.max(tmp0_1, b_0);
          } else {
            horizontalRun = 0;
            columnRuns[x - row.left_1 | 0] = 0;
          }
        }
         while (inductionVariable_0 < last_0);
    }
     while (inductionVariable < last);
  var tmp_4;
  var tmp_5;
  if (equalsLong(ink, new Long(0, 0))) {
    tmp_5 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_5 = fromInt(longestHorizontal);
    var tmp_6 = multiply(this_5, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_6 = fromInt(row.get_width_j0q4yl_k$());
    var tmp$ret$10 = multiply(this_6, fromInt(55));
    tmp_5 = compare(tmp_6, tmp$ret$10) >= 0;
  }
  if (tmp_5) {
    tmp_4 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_7 = fromInt(longestVertical);
    var tmp_7 = multiply(this_7, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_8 = fromInt(row.get_height_e7t92o_k$());
    var tmp$ret$12 = multiply(this_8, fromInt(65));
    tmp_4 = compare(tmp_7, tmp$ret$12) >= 0;
  }
  return tmp_4;
};
protoOf(Detector).fallbackCleanColumn_mahumq_k$ = function (region) {
  var tmp0_elvis_lhs = bestGutter(this, region, false);
  var tmp;
  if (tmp0_elvis_lhs == null) {
    return null;
  } else {
    tmp = tmp0_elvis_lhs;
  }
  var axis = tmp;
  var left = region.copy$default_3bk1ze_k$(VOID, VOID, axis);
  var right = region.copy$default_3bk1ze_k$(axis);
  var tmp_0;
  var tmp_1;
  var tmp_2;
  var tmp_3;
  var tmp_4;
  var tmp_5;
  var tmp_6;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(left.get_width_j0q4yl_k$());
  var tmp_7 = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(region.get_width_j0q4yl_k$());
  var tmp$ret$1 = multiply(this_1, fromInt(25));
  if (compare(tmp_7, tmp$ret$1) < 0) {
    tmp_6 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(right.get_width_j0q4yl_k$());
    var tmp_8 = multiply(this_2, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(region.get_width_j0q4yl_k$());
    var tmp$ret$3 = multiply(this_3, fromInt(25));
    tmp_6 = compare(tmp_8, tmp$ret$3) < 0;
  }
  if (tmp_6) {
    tmp_5 = true;
  } else {
    tmp_5 = !this.hasContent_373tjo_k$(left);
  }
  if (tmp_5) {
    tmp_4 = true;
  } else {
    tmp_4 = !this.hasContent_373tjo_k$(right);
  }
  if (tmp_4) {
    tmp_3 = true;
  } else {
    tmp_3 = this.isSparseRow_wmoo6z_k$(left);
  }
  if (tmp_3) {
    tmp_2 = true;
  } else {
    tmp_2 = this.isSparseRow_wmoo6z_k$(right);
  }
  if (tmp_2) {
    tmp_1 = true;
  } else {
    tmp_1 = this.isLikelyBorderFragment_dasckf_k$(left);
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    tmp_0 = this.isLikelyBorderFragment_dasckf_k$(right);
  }
  if (tmp_0)
    return null;
  return axis;
};
protoOf(Detector).retryRejectedRowColumns_cjkyfl_k$ = function (row, maximum, rightToLeft) {
  if (maximum < 2 || row.get_width_j0q4yl_k$() < 72 || row.get_height_e7t92o_k$() < 40)
    return null;
  var columns = mutableListOf([row]);
  $l$loop_7: while (columns.get_size_woubt6_k$() < maximum) {
    var changed = false;
    var inductionVariable = 0;
    var last = columns.get_size_woubt6_k$() - 1 | 0;
    if (inductionVariable <= last)
      $l$loop_6: do {
        var i = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        var current = columns.get_c1px32_k$(i);
        if (current.get_width_j0q4yl_k$() < 72 || current.get_height_e7t92o_k$() < 40)
          continue $l$loop_6;
        var options = distinct_0(sequence(PanelDetectionCore$Detector$retryRejectedRowColumns$slambda_0(this, current, null)));
        // Inline function 'kotlin.comparisons.maxOf' call
        var b = current.get_width_j0q4yl_k$() / 75 | 0;
        // Inline function 'kotlin.comparisons.minOf' call
        var b_0 = Math.max(2, b);
        var radius = Math.min(8, b_0);
        var axis = null;
        var attempted = 0;
        var unsafeSeam = 0;
        var leftNotIllustrated = 0;
        var rightNotIllustrated = 0;
        var _iterator__ex2g4s = options.iterator_jk1svi_k$();
        $l$loop_5: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
          var proposal = _iterator__ex2g4s.next_20eer_k$();
          var inductionVariable_0 = 0;
          if (inductionVariable_0 <= radius)
            $l$loop_4: do {
              var distance = inductionVariable_0;
              inductionVariable_0 = inductionVariable_0 + 1 | 0;
              var neighbours = distance === 0 ? listOf(proposal) : listOf_0([proposal - distance | 0, proposal + distance | 0]);
              var _iterator__ex2g4s_0 = neighbours.iterator_jk1svi_k$();
              $l$loop_3: while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
                var cut = _iterator__ex2g4s_0.next_20eer_k$();
                if (cut <= (current.left_1 + 2 | 0) || cut >= (current.right_1 - 2 | 0))
                  continue $l$loop_3;
                attempted = attempted + 1 | 0;
                if (!retryRejectedRowColumns$safeVerticalSeam(this, current, cut)) {
                  unsafeSeam = unsafeSeam + 1 | 0;
                  continue $l$loop_3;
                }
                if (!retryRejectedRowColumns$likelyIllustratedColumn(row, this, current.copy$default_3bk1ze_k$(VOID, VOID, cut))) {
                  leftNotIllustrated = leftNotIllustrated + 1 | 0;
                  continue $l$loop_3;
                }
                if (!retryRejectedRowColumns$likelyIllustratedColumn(row, this, current.copy$default_3bk1ze_k$(cut))) {
                  rightNotIllustrated = rightNotIllustrated + 1 | 0;
                  continue $l$loop_3;
                }
                axis = cut;
                break $l$loop_3;
              }
              if (!(axis == null))
                break $l$loop_4;
            }
             while (!(distance === radius));
          if (!(axis == null))
            break $l$loop_5;
        }
        if (axis == null) {
          var tmp0_safe_receiver = this.trace_1;
          if (tmp0_safe_receiver == null)
            null;
          else
            tmp0_safe_receiver(new PanelDebugEvent('column-retry', current, 'reject', 'attempted=' + attempted + ' unsafeSeam=' + unsafeSeam + ' ' + ('leftNotIllustrated=' + leftNotIllustrated + ' ') + ('rightNotIllustrated=' + rightNotIllustrated)));
          continue $l$loop_6;
        }
        // Inline function 'kotlin.requireNotNull' call
        var tmp0 = axis;
        var tmp$ret$3;
        $l$block: {
          // Inline function 'kotlin.requireNotNull' call
          if (tmp0 == null) {
            var message = 'Required value was null.';
            throw IllegalArgumentException_init_$Create$_0(toString_1(message));
          } else {
            tmp$ret$3 = tmp0;
            break $l$block;
          }
        }
        var cut_0 = tmp$ret$3;
        var tmp1_safe_receiver = this.trace_1;
        if (tmp1_safe_receiver == null)
          null;
        else
          tmp1_safe_receiver(new PanelDebugEvent('column-retry', current, 'split', 'safe vertical seam x=' + cut_0 + ' after ' + attempted + ' attempts'));
        columns.removeAt_6niowx_k$(i);
        columns.add_dl6gt3_k$(i, current.copy$default_3bk1ze_k$(VOID, VOID, cut_0));
        columns.add_dl6gt3_k$(i + 1 | 0, current.copy$default_3bk1ze_k$(cut_0));
        changed = true;
        break $l$loop_6;
      }
       while (inductionVariable <= last);
    if (!changed)
      break $l$loop_7;
  }
  // Inline function 'kotlin.takeIf' call
  var tmp;
  var containsArg = columns.get_size_woubt6_k$();
  if (2 <= containsArg ? containsArg <= maximum : false) {
    tmp = columns;
  } else {
    tmp = null;
  }
  var tmp2_safe_receiver = tmp;
  var tmp_0;
  if (tmp2_safe_receiver == null) {
    tmp_0 = null;
  } else {
    // Inline function 'kotlin.let' call
    tmp_0 = rightToLeft ? reversed(tmp2_safe_receiver) : tmp2_safe_receiver;
  }
  return tmp_0;
};
protoOf(Detector).recoverSingleStackedColumn_5knyux_k$ = function (tier, recovered, maximum) {
  if (maximum < 3 || !(recovered.get_size_woubt6_k$() === 2) || tier.get_width_j0q4yl_k$() < 320 || tier.get_height_e7t92o_k$() < 200)
    return null;
  // Inline function 'kotlin.collections.sortedBy' call
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp = PanelDetectionCore$Detector$recoverSingleStackedColumn$lambda;
  var tmp$ret$0 = new sam$kotlin_Comparator$0_1(tmp);
  var leftToRight = sortedWith(recovered, tmp$ret$0);
  var tmp_0;
  if (!(leftToRight.get_c1px32_k$(0).left_1 === tier.left_1) || !(leftToRight.get_c1px32_k$(1).right_1 === tier.right_1) || !(leftToRight.get_c1px32_k$(0).right_1 === leftToRight.get_c1px32_k$(1).left_1)) {
    tmp_0 = true;
  } else {
    var tmp$ret$2;
    $l$block_0: {
      // Inline function 'kotlin.collections.any' call
      var tmp_1;
      if (isInterface(recovered, Collection)) {
        tmp_1 = recovered.isEmpty_y1axqb_k$();
      } else {
        tmp_1 = false;
      }
      if (tmp_1) {
        tmp$ret$2 = false;
        break $l$block_0;
      }
      var _iterator__ex2g4s = recovered.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        var tmp_2;
        if (!(element.top_1 === tier.top_1) || !(element.bottom_1 === tier.bottom_1)) {
          tmp_2 = true;
        } else {
          // Inline function 'kotlin.Long.times' call
          var this_0 = fromInt(element.get_width_j0q4yl_k$());
          var tmp_3 = multiply(this_0, fromInt(100));
          // Inline function 'kotlin.Long.times' call
          var this_1 = fromInt(tier.get_width_j0q4yl_k$());
          var tmp$ret$4 = multiply(this_1, fromInt(28));
          tmp_2 = compare(tmp_3, tmp$ret$4) < 0;
        }
        if (tmp_2) {
          tmp$ret$2 = true;
          break $l$block_0;
        }
      }
      tmp$ret$2 = false;
    }
    tmp_0 = tmp$ret$2;
  }
  if (tmp_0)
    return null;
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(recovered, 10));
  var _iterator__ex2g4s_0 = recovered.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s_0.next_20eer_k$();
    var axis = bestGutter(this, item, true);
    var tmp_4;
    if (axis == null) {
      tmp_4 = null;
    } else {
      var upper = item.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis);
      var lower = item.copy$default_3bk1ze_k$(VOID, axis);
      var tmp_5;
      var tmp_6;
      var tmp_7;
      var tmp_8;
      var tmp_9;
      var tmp_10;
      var tmp_11;
      var tmp_12;
      // Inline function 'kotlin.Long.times' call
      var this_2 = fromInt(upper.get_height_e7t92o_k$());
      var tmp_13 = multiply(this_2, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_3 = fromInt(item.get_height_e7t92o_k$());
      var tmp$ret$7 = multiply(this_3, fromInt(28));
      if (compare(tmp_13, tmp$ret$7) < 0) {
        tmp_12 = true;
      } else {
        // Inline function 'kotlin.Long.times' call
        var this_4 = fromInt(lower.get_height_e7t92o_k$());
        var tmp_14 = multiply(this_4, fromInt(100));
        // Inline function 'kotlin.Long.times' call
        var this_5 = fromInt(item.get_height_e7t92o_k$());
        var tmp$ret$9 = multiply(this_5, fromInt(28));
        tmp_12 = compare(tmp_14, tmp$ret$9) < 0;
      }
      if (tmp_12) {
        tmp_11 = true;
      } else {
        tmp_11 = !this.hasContent_373tjo_k$(upper);
      }
      if (tmp_11) {
        tmp_10 = true;
      } else {
        tmp_10 = !this.hasContent_373tjo_k$(lower);
      }
      if (tmp_10) {
        tmp_9 = true;
      } else {
        tmp_9 = this.isSparseRow_wmoo6z_k$(upper);
      }
      if (tmp_9) {
        tmp_8 = true;
      } else {
        tmp_8 = this.isSparseRow_wmoo6z_k$(lower);
      }
      if (tmp_8) {
        tmp_7 = true;
      } else {
        tmp_7 = this.isLikelyBorderFragment_dasckf_k$(upper);
      }
      if (tmp_7) {
        tmp_6 = true;
      } else {
        tmp_6 = this.isLikelyBorderFragment_dasckf_k$(lower);
      }
      if (tmp_6) {
        tmp_5 = null;
      } else {
        tmp_5 = listOf_0([upper, lower]);
      }
      tmp_4 = tmp_5;
    }
    var tmp$ret$10 = tmp_4;
    destination.add_utx5q5_k$(tmp$ret$10);
  }
  var candidates = destination;
  var tmp$ret$13;
  $l$block_1: {
    // Inline function 'kotlin.collections.count' call
    var tmp_15;
    if (isInterface(candidates, Collection)) {
      tmp_15 = candidates.isEmpty_y1axqb_k$();
    } else {
      tmp_15 = false;
    }
    if (tmp_15) {
      tmp$ret$13 = 0;
      break $l$block_1;
    }
    var count = 0;
    var _iterator__ex2g4s_1 = candidates.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
      var element_0 = _iterator__ex2g4s_1.next_20eer_k$();
      if (!(element_0 == null)) {
        count = count + 1 | 0;
        checkCountOverflow(count);
      }
    }
    tmp$ret$13 = count;
  }
  if (!(tmp$ret$13 === 1))
    return null;
  // Inline function 'kotlin.collections.flatMapIndexed' call
  // Inline function 'kotlin.collections.flatMapIndexedTo' call
  var destination_0 = ArrayList_init_$Create$();
  var index = 0;
  var _iterator__ex2g4s_2 = recovered.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
    var element_1 = _iterator__ex2g4s_2.next_20eer_k$();
    var _unary__edvuaz = index;
    index = _unary__edvuaz + 1 | 0;
    var i = checkIndexOverflow(_unary__edvuaz);
    var tmp0_elvis_lhs = candidates.get_c1px32_k$(i);
    var list = tmp0_elvis_lhs == null ? listOf(element_1) : tmp0_elvis_lhs;
    addAll(destination_0, list);
  }
  return destination_0;
};
protoOf(Detector).recoverDarkGutter_t58v6e_k$ = function (r, horizontal, allowStrongFramedFallback) {
  var length = horizontal ? r.get_height_e7t92o_k$() : r.get_width_j0q4yl_k$();
  var span = horizontal ? r.get_width_j0q4yl_k$() : r.get_height_e7t92o_k$();
  if (length < 120 || span < 110)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = length / 5 | 0;
  var minChild = Math.max(28, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = length / 100 | 0;
  var minBand = Math.max(5, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = length / 14 | 0;
  var maxBand = Math.max(14, b_1);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = span / 160 | 0;
  var sampleStep = Math.max(1, b_2);
  var acrossStart = horizontal ? r.left_1 : r.top_1;
  var acrossEnd = horizontal ? r.right_1 : r.bottom_1;
  // Inline function 'kotlin.collections.mutableListOf' call
  var bands = ArrayList_init_$Create$();
  var runStart = {_v: -1};
  // Inline function 'kotlin.run' call
  var first = (horizontal ? r.top_1 : r.left_1) + minChild | 0;
  // Inline function 'kotlin.run' call
  var last = (horizontal ? r.bottom_1 : r.right_1) - minChild | 0;
  if (first >= last)
    return null;
  var inductionVariable = first;
  if (inductionVariable < last)
    do {
      var axis = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var dark = recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, horizontal, this, axis, PanelDetectionCore$Detector$recoverDarkGutter$lambda) >= 97;
      if (dark && runStart._v < 0) {
        runStart._v = axis;
      }
      if (!dark && runStart._v >= 0) {
        recoverDarkGutter$finish(runStart, minBand, maxBand, bands, axis);
      }
    }
     while (inductionVariable < last);
  recoverDarkGutter$finish(runStart, minBand, maxBand, bands, last);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_3 = length / 125 | 0;
  var gap = Math.max(3, b_3);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_4 = length / 55 | 0;
  var artOffset = Math.max(9, b_4);
  // Inline function 'kotlin.collections.sortedByDescending' call
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp = PanelDetectionCore$Detector$recoverDarkGutter$lambda_0;
  var tmp$ret$11 = new sam$kotlin_Comparator$0_2(tmp);
  var tmp$ret$12 = sortedWith(bands, tmp$ret$11);
  var _iterator__ex2g4s = take(tmp$ret$12, 8).iterator_jk1svi_k$();
  $l$loop_1: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var band = _iterator__ex2g4s.next_20eer_k$();
    var before = band.start_1 - gap | 0;
    var after = band.end_1 + gap | 0;
    var artBefore = band.start_1 - artOffset | 0;
    var artAfter = band.end_1 + artOffset | 0;
    if (artBefore <= (first - minChild | 0) || artAfter >= (last + minChild | 0))
      continue $l$loop_1;
    var brightBefore = recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, horizontal, this, before, PanelDetectionCore$Detector$recoverDarkGutter$lambda_1);
    var brightAfter = recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, horizontal, this, after, PanelDetectionCore$Detector$recoverDarkGutter$lambda_2);
    var inkBefore = recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, horizontal, this, artBefore, PanelDetectionCore$Detector$recoverDarkGutter$lambda_3);
    var inkAfter = recoverDarkGutter$fraction(acrossStart, acrossEnd, sampleStep, horizontal, this, artAfter, PanelDetectionCore$Detector$recoverDarkGutter$lambda_4);
    var standardDarkSeam = brightBefore >= 70 && brightAfter >= 70 && inkBefore >= 22 && inkAfter >= 22;
    var tmp_0;
    var tmp_1;
    var tmp_2;
    if (allowStrongFramedFallback && horizontal) {
      var tmp_3 = band.end_1 - band.start_1 | 0;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_5 = length / 65 | 0;
      tmp_2 = tmp_3 >= Math.max(14, b_5);
    } else {
      tmp_2 = false;
    }
    if (tmp_2) {
      tmp_1 = brightBefore >= 60;
    } else {
      tmp_1 = false;
    }
    if (tmp_1) {
      tmp_0 = brightAfter >= 60;
    } else {
      tmp_0 = false;
    }
    var stronglyFramed = tmp_0;
    if (!standardDarkSeam && !stronglyFramed)
      continue $l$loop_1;
    var axis_0 = (band.start_1 + band.end_1 | 0) / 2 | 0;
    var firstPart = horizontal ? r.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis_0) : r.copy$default_3bk1ze_k$(VOID, VOID, axis_0);
    var secondPart = horizontal ? r.copy$default_3bk1ze_k$(VOID, axis_0) : r.copy$default_3bk1ze_k$(axis_0);
    var tmp_4;
    var tmp_5;
    var tmp_6;
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(firstPart.get_width_j0q4yl_k$());
    var tmp_7 = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(r.get_width_j0q4yl_k$());
    var tmp$ret$15 = multiply(this_1, fromInt(18));
    if (compare(tmp_7, tmp$ret$15) < 0) {
      tmp_6 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_2 = fromInt(secondPart.get_width_j0q4yl_k$());
      var tmp_8 = multiply(this_2, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_3 = fromInt(r.get_width_j0q4yl_k$());
      var tmp$ret$17 = multiply(this_3, fromInt(18));
      tmp_6 = compare(tmp_8, tmp$ret$17) < 0;
    }
    if (tmp_6) {
      tmp_5 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_4 = fromInt(firstPart.get_height_e7t92o_k$());
      var tmp_9 = multiply(this_4, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_5 = fromInt(r.get_height_e7t92o_k$());
      var tmp$ret$19 = multiply(this_5, fromInt(18));
      tmp_5 = compare(tmp_9, tmp$ret$19) < 0;
    }
    if (tmp_5) {
      tmp_4 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_6 = fromInt(secondPart.get_height_e7t92o_k$());
      var tmp_10 = multiply(this_6, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_7 = fromInt(r.get_height_e7t92o_k$());
      var tmp$ret$21 = multiply(this_7, fromInt(18));
      tmp_4 = compare(tmp_10, tmp$ret$21) < 0;
    }
    if (tmp_4)
      continue $l$loop_1;
    if (recoverDarkGutter$hasIndependentIllustration(this, horizontal, firstPart) && recoverDarkGutter$hasIndependentIllustration(this, horizontal, secondPart))
      return axis_0;
  }
  return null;
};
protoOf(Detector).recoverDarkGutter$default_5t34f1_k$ = function (r, horizontal, allowStrongFramedFallback, $super) {
  allowStrongFramedFallback = allowStrongFramedFallback === VOID ? false : allowStrongFramedFallback;
  return $super === VOID ? this.recoverDarkGutter_t58v6e_k$(r, horizontal, allowStrongFramedFallback) : $super.recoverDarkGutter_t58v6e_k$.call(this, r, horizontal, allowStrongFramedFallback);
};
protoOf(Detector).partitionRows_fd5xew_k$ = function (whole, allowPaleGrayRecovery, allowDarkRecovery) {
  // Inline function 'kotlin.collections.mutableListOf' call
  var rows = ArrayList_init_$Create$();
  partitionRows$visit(rows, this, allowPaleGrayRecovery, allowDarkRecovery, whole, 0);
  return rows;
};
protoOf(Detector).partition_9ipvmf_k$ = function (region, depth) {
  if (this.invalid_1 || depth > 10)
    return null;
  var cleanHorizontal = bestGutter(this, region, true);
  var cleanVertical = bestGutter(this, region, false);
  var thinHorizontal = cleanHorizontal == null ? thinLineGutter(this, region, true) : null;
  var thinVertical = cleanVertical == null ? thinLineGutter(this, region, false) : null;
  var adaptiveHorizontal = cleanHorizontal == null && cleanVertical == null ? adaptiveGutterCandidate(this, region, true) : null;
  var adaptiveVertical = cleanHorizontal == null && cleanVertical == null ? adaptiveGutterCandidate(this, region, false) : null;
  var tmp;
  if (cleanHorizontal == null) {
    tmp = null;
  } else {
    // Inline function 'kotlin.takeIf' call
    var tmp_0;
    if (partition$viable(region, this, true, cleanHorizontal)) {
      tmp_0 = cleanHorizontal;
    } else {
      tmp_0 = null;
    }
    tmp = tmp_0;
  }
  var tmp1_safe_receiver = tmp;
  var tmp_1;
  if (tmp1_safe_receiver == null) {
    tmp_1 = null;
  } else {
    // Inline function 'kotlin.let' call
    tmp_1 = to(true, tmp1_safe_receiver);
  }
  var tmp2_elvis_lhs = tmp_1;
  var tmp_2;
  if (tmp2_elvis_lhs == null) {
    var tmp_3;
    if (cleanVertical == null) {
      tmp_3 = null;
    } else {
      // Inline function 'kotlin.takeIf' call
      var tmp_4;
      if (partition$viable(region, this, false, cleanVertical)) {
        tmp_4 = cleanVertical;
      } else {
        tmp_4 = null;
      }
      tmp_3 = tmp_4;
    }
    var tmp4_safe_receiver = tmp_3;
    var tmp_5;
    if (tmp4_safe_receiver == null) {
      tmp_5 = null;
    } else {
      // Inline function 'kotlin.let' call
      tmp_5 = to(false, tmp4_safe_receiver);
    }
    tmp_2 = tmp_5;
  } else {
    tmp_2 = tmp2_elvis_lhs;
  }
  var tmp5_elvis_lhs = tmp_2;
  var tmp_6;
  if (tmp5_elvis_lhs == null) {
    var tmp_7;
    if (thinHorizontal == null) {
      tmp_7 = null;
    } else {
      // Inline function 'kotlin.takeIf' call
      var tmp_8;
      if (partition$viable(region, this, true, thinHorizontal)) {
        tmp_8 = thinHorizontal;
      } else {
        tmp_8 = null;
      }
      tmp_7 = tmp_8;
    }
    var tmp7_safe_receiver = tmp_7;
    var tmp_9;
    if (tmp7_safe_receiver == null) {
      tmp_9 = null;
    } else {
      // Inline function 'kotlin.let' call
      tmp_9 = to(true, tmp7_safe_receiver);
    }
    tmp_6 = tmp_9;
  } else {
    tmp_6 = tmp5_elvis_lhs;
  }
  var tmp8_elvis_lhs = tmp_6;
  var tmp_10;
  if (tmp8_elvis_lhs == null) {
    var tmp_11;
    if (thinVertical == null) {
      tmp_11 = null;
    } else {
      // Inline function 'kotlin.takeIf' call
      var tmp_12;
      if (partition$viable(region, this, false, thinVertical)) {
        tmp_12 = thinVertical;
      } else {
        tmp_12 = null;
      }
      tmp_11 = tmp_12;
    }
    var tmp10_safe_receiver = tmp_11;
    var tmp_13;
    if (tmp10_safe_receiver == null) {
      tmp_13 = null;
    } else {
      // Inline function 'kotlin.let' call
      tmp_13 = to(false, tmp10_safe_receiver);
    }
    tmp_10 = tmp_13;
  } else {
    tmp_10 = tmp8_elvis_lhs;
  }
  var tmp11_elvis_lhs = tmp_10;
  var tmp_14;
  if (tmp11_elvis_lhs == null) {
    var tmp_15;
    if (!(partialVerticalGutter(this, region) == null)) {
      tmp_15 = to(false, ensureNotNull(partialVerticalGutter(this, region)));
    } else if (adaptiveHorizontal == null && adaptiveVertical == null) {
      tmp_15 = null;
    } else if (adaptiveHorizontal == null) {
      var tmp_16;
      if (adaptiveVertical == null) {
        tmp_16 = null;
      } else {
        // Inline function 'kotlin.let' call
        tmp_16 = to(false, adaptiveVertical.first_1);
      }
      tmp_15 = tmp_16;
    } else if (adaptiveVertical == null) {
      // Inline function 'kotlin.let' call
      tmp_15 = to(true, adaptiveHorizontal.first_1);
    } else if (adaptiveVertical.second_1 > adaptiveHorizontal.second_1) {
      tmp_15 = to(false, adaptiveVertical.first_1);
    } else {
      tmp_15 = to(true, adaptiveHorizontal.first_1);
    }
    tmp_14 = tmp_15;
  } else {
    tmp_14 = tmp11_elvis_lhs;
  }
  var split = tmp_14;
  if (split == null) {
    var tmp13_safe_receiver = this.trace_1;
    if (tmp13_safe_receiver == null)
      null;
    else
      tmp13_safe_receiver(new PanelDebugEvent('recursive', region, 'keep', 'no validated clean, thin or adaptive gutter'));
    this.leaves_1 = this.leaves_1 + 1 | 0;
    if (this.leaves_1 > 32) {
      this.invalid_1 = true;
      return null;
    }
    return new Leaf(region);
  }
  var isHorizontal = split.component1_7eebsc_k$();
  var mid = split.component2_7eebsb_k$();
  var tmp14_safe_receiver = this.trace_1;
  if (tmp14_safe_receiver == null)
    null;
  else
    tmp14_safe_receiver(new PanelDebugEvent('recursive', region, 'split', isHorizontal ? 'horizontal candidate y=' + mid : 'vertical candidate x=' + mid));
  var first = isHorizontal ? region.copy$default_3bk1ze_k$(VOID, VOID, VOID, mid) : region.copy$default_3bk1ze_k$(VOID, VOID, mid);
  var second = isHorizontal ? region.copy$default_3bk1ze_k$(VOID, mid) : region.copy$default_3bk1ze_k$(mid);
  if (!this.hasContent_373tjo_k$(first) || !this.hasContent_373tjo_k$(second)) {
    var tmp15_safe_receiver = this.trace_1;
    if (tmp15_safe_receiver == null)
      null;
    else
      tmp15_safe_receiver(new PanelDebugEvent('recursive', region, 'reject', 'candidate would leave an ink-poor child'));
    this.leaves_1 = this.leaves_1 + 1 | 0;
    if (this.leaves_1 > 32) {
      this.invalid_1 = true;
      return null;
    }
    return new Leaf(region);
  }
  var tmp16_elvis_lhs = this.partition_9ipvmf_k$(first, depth + 1 | 0);
  var tmp_17;
  if (tmp16_elvis_lhs == null) {
    return null;
  } else {
    tmp_17 = tmp16_elvis_lhs;
  }
  var a = tmp_17;
  var tmp17_elvis_lhs = this.partition_9ipvmf_k$(second, depth + 1 | 0);
  var tmp_18;
  if (tmp17_elvis_lhs == null) {
    return null;
  } else {
    tmp_18 = tmp17_elvis_lhs;
  }
  var b = tmp_18;
  return new Split(isHorizontal, a, b);
};
protoOf(Detector).isLikelyBorderFragment_dasckf_k$ = function (r) {
  if (r.get_width_j0q4yl_k$() < 12 || r.get_height_e7t92o_k$() < 12)
    return false;
  var tmp0 = r.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = r.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = Math.min(tmp0, b) / 180 | 0;
  var step = Math.max(1, b_0);
  var cols = new Int32Array(((r.get_width_j0q4yl_k$() + step | 0) - 1 | 0) / step | 0);
  var rows = new Int32Array(((r.get_height_e7t92o_k$() + step | 0) - 1 | 0) / step | 0);
  var ink = 0;
  var inductionVariable = 0;
  var last = rows.length - 1 | 0;
  if (inductionVariable <= last)
    do {
      var iy = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = 0;
      var last_0 = cols.length - 1 | 0;
      if (inductionVariable_0 <= last_0)
        do {
          var ix = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var pixel = this.gray_1[(imul_0(r.top_1 + imul_0(iy, step) | 0, this.width_1) + r.left_1 | 0) + imul_0(ix, step) | 0] & 255;
          if (pixel < 220) {
            ink = ink + 1 | 0;
            cols[ix] = cols[ix] + 1 | 0;
            rows[iy] = rows[iy] + 1 | 0;
          }
        }
         while (inductionVariable_0 <= last_0);
    }
     while (inductionVariable <= last);
  var total = imul_0(cols.length, rows.length);
  if (ink === 0 || imul_0(ink, 100) >= imul_0(total, 7))
    return false;
  var tmp0_elvis_lhs = maxOrNull(cols);
  var vertical = tmp0_elvis_lhs == null ? 0 : tmp0_elvis_lhs;
  var tmp1_elvis_lhs = maxOrNull(rows);
  var horizontal = tmp1_elvis_lhs == null ? 0 : tmp1_elvis_lhs;
  return imul_0(vertical, 100) >= imul_0(ink, 85) || imul_0(horizontal, 100) >= imul_0(ink, 85);
};
protoOf(Detector).hasContent_373tjo_k$ = function (r) {
  var tmp0 = r.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = r.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = Math.min(tmp0, b) / 100 | 0;
  var step_0 = Math.max(1, b_0);
  var ink = 0;
  var samples = 0;
  var progression = step(until(r.top_1, r.bottom_1), step_0);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_1 = progression.step_1;
  if (step_1 > 0 && inductionVariable <= last || (step_1 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_1 | 0;
      var progression_0 = step(until(r.left_1, r.right_1), step_0);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_2 = progression_0.step_1;
      if (step_2 > 0 && inductionVariable_0 <= last_0 || (step_2 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_2 | 0;
          samples = samples + 1 | 0;
          if ((this.gray_1[imul_0(y, this.width_1) + x | 0] & 255) < 220) {
            ink = ink + 1 | 0;
          }
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  return samples > 0 && imul_0(ink, 100) >= imul_0(samples, 2);
};
function sam$kotlin_Comparator$0_5(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_5).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_5).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_5).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_5).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_5).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_6(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_6).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_6).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_6).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_6).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_6).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_7(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_7).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_7).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_7).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_7).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_7).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_8(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_8).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_8).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_8).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_8).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_8).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_9(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_9).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_9).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_9).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_9).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_9).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_10(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_10).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_10).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_10).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_10).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_10).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function coalesceShallowSameColumnFragment$strongHorizontalFrame($height, $gray, $width, left, right, y) {
  if (y <= 2 || y >= ($height - 2 | 0))
    return true;
  var regionWidth = right - left | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = regionWidth / 128 | 0;
  var stepX = Math.max(1, b);
  var inductionVariable = y - 2 | 0;
  var last = y + 2 | 0;
  if (inductionVariable <= last)
    do {
      var yy = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var dark = 0;
      var total = 0;
      var progression = step(until(left, right), stepX);
      var inductionVariable_0 = progression.first_1;
      var last_0 = progression.last_1;
      var step_0 = progression.step_1;
      if (step_0 > 0 && inductionVariable_0 <= last_0 || (step_0 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_0 | 0;
          total = total + 1 | 0;
          if (($gray[imul_0(yy, $width) + x | 0] & 255) < 130) {
            dark = dark + 1 | 0;
          }
        }
         while (!(x === last_0));
      if (total > 0 && imul_0(dark, 100) >= imul_0(total, 70))
        return true;
    }
     while (!(yy === last));
  return false;
}
function coalesceSparsePageEdgeStrip$qualifies($width, $height, $gray, strip, top) {
  var tmp;
  if (!(strip.left_1 === 0) || !(strip.right_1 === $width) || strip.get_height_e7t92o_k$() <= 0) {
    tmp = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(strip.get_height_e7t92o_k$());
    var tmp_0 = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt($height);
    var tmp$ret$1 = multiply(this_1, fromInt(8));
    tmp = compare(tmp_0, tmp$ret$1) > 0;
  }
  if (tmp)
    return false;
  if (top && !(strip.top_1 === 0))
    return false;
  if (!top && !(strip.bottom_1 === $height))
    return false;
  var dark = 0;
  var faint = 0;
  var tmp0 = fromInt($width);
  // Inline function 'kotlin.Long.times' call
  var other = strip.get_height_e7t92o_k$();
  var area = multiply(tmp0, fromInt(other));
  var inductionVariable = strip.top_1;
  var last = strip.bottom_1;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = 0;
      if (inductionVariable_0 < $width)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var v = $gray[imul_0(y, $width) + x | 0] & 255;
          if (v < 180) {
            dark = dark + 1 | 0;
          }
          if (v < 220) {
            faint = faint + 1 | 0;
          }
          var tmp_1;
          // Inline function 'kotlin.Long.times' call
          var this_2 = fromInt(dark);
          var tmp_2 = multiply(this_2, fromInt(100));
          // Inline function 'kotlin.Long.times' call
          var tmp$ret$4 = multiply(area, fromInt(3));
          if (compare(tmp_2, tmp$ret$4) >= 0) {
            tmp_1 = true;
          } else {
            // Inline function 'kotlin.Long.times' call
            var this_3 = fromInt(faint);
            var tmp_3 = multiply(this_3, fromInt(100));
            // Inline function 'kotlin.Long.times' call
            // Inline function 'kotlin.Long.div' call
            var this_4 = multiply(area, fromInt(55));
            var tmp$ret$7 = divide(this_4, fromInt(10));
            tmp_1 = compare(tmp_3, tmp$ret$7) >= 0;
          }
          if (tmp_1)
            return false;
        }
         while (inductionVariable_0 < $width);
    }
     while (inductionVariable < last);
  var boundary = top ? strip.bottom_1 : strip.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = boundary - 2 | 0;
  var from = Math.max(0, b);
  var tmp0_0 = $height - 1 | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = boundary + 2 | 0;
  var to = Math.min(tmp0_0, b_0);
  var inductionVariable_1 = from;
  if (inductionVariable_1 <= to)
    do {
      var y_0 = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      var ruleInk = 0;
      var inductionVariable_2 = 0;
      if (inductionVariable_2 < $width)
        do {
          var x_0 = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + 1 | 0;
          if (($gray[imul_0(y_0, $width) + x_0 | 0] & 255) < 130) {
            ruleInk = ruleInk + 1 | 0;
          }
        }
         while (inductionVariable_2 < $width);
      if (imul_0(ruleInk, 100) >= imul_0($width, 70))
        return false;
    }
     while (!(y_0 === to));
  return true;
}
function coalesceSparsePageEdgeStrip$touchesAndCovers($height, $width, neighbors) {
  var tmp;
  if (neighbors.isEmpty_y1axqb_k$()) {
    tmp = true;
  } else {
    var tmp$ret$0;
    $l$block_0: {
      // Inline function 'kotlin.collections.none' call
      var tmp_0;
      if (isInterface(neighbors, Collection)) {
        tmp_0 = neighbors.isEmpty_y1axqb_k$();
      } else {
        tmp_0 = false;
      }
      if (tmp_0) {
        tmp$ret$0 = true;
        break $l$block_0;
      }
      var _iterator__ex2g4s = neighbors.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        // Inline function 'kotlin.Long.times' call
        var this_0 = fromInt(element.get_height_e7t92o_k$());
        var tmp_1 = multiply(this_0, fromInt(100));
        // Inline function 'kotlin.Long.times' call
        var this_1 = fromInt($height);
        var tmp$ret$2 = multiply(this_1, fromInt(12));
        if (compare(tmp_1, tmp$ret$2) >= 0) {
          tmp$ret$0 = false;
          break $l$block_0;
        }
      }
      tmp$ret$0 = true;
    }
    tmp = tmp$ret$0;
  }
  if (tmp)
    return false;
  // Inline function 'kotlin.collections.sortedBy' call
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_2 = PanelDetectionCore$coalesceSparsePageEdgeStrip$touchesAndCovers$lambda;
  var tmp$ret$4 = new sam$kotlin_Comparator$0_5(tmp_2);
  var ordered = sortedWith(neighbors, tmp$ret$4);
  var cursor = 0;
  var _iterator__ex2g4s_0 = ordered.iterator_jk1svi_k$();
  $l$loop: while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var r = _iterator__ex2g4s_0.next_20eer_k$();
    if (r.left_1 > cursor)
      return false;
    var tmp0 = cursor;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b = r.right_1;
    cursor = Math.max(tmp0, b);
    if (cursor >= $width)
      break $l$loop;
  }
  return cursor >= $width;
}
function consolidateShallowDialogueStrip$slices(result, row) {
  // Inline function 'kotlin.collections.filter' call
  // Inline function 'kotlin.collections.filterTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s = result.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    if (element.top_1 === row.top_1 && element.bottom_1 === row.bottom_1) {
      destination.add_utx5q5_k$(element);
    }
  }
  return destination;
}
function consolidateShallowDialogueStrip$coversWidth($width, parts) {
  if (parts.isEmpty_y1axqb_k$())
    return false;
  // Inline function 'kotlin.collections.sortedBy' call
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp = PanelDetectionCore$consolidateShallowDialogueStrip$coversWidth$lambda;
  var tmp$ret$0 = new sam$kotlin_Comparator$0_6(tmp);
  var ordered = sortedWith(parts, tmp$ret$0);
  var tmp_0;
  if (first(ordered).left_1 === 0 && last(ordered).right_1 === $width) {
    var tmp0 = zipWithNext(ordered);
    var tmp$ret$2;
    $l$block_0: {
      // Inline function 'kotlin.collections.all' call
      var tmp_1;
      if (isInterface(tmp0, Collection)) {
        tmp_1 = tmp0.isEmpty_y1axqb_k$();
      } else {
        tmp_1 = false;
      }
      if (tmp_1) {
        tmp$ret$2 = true;
        break $l$block_0;
      }
      var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        var a = element.component1_7eebsc_k$();
        var b = element.component2_7eebsb_k$();
        if (!(a.right_1 === b.left_1)) {
          tmp$ret$2 = false;
          break $l$block_0;
        }
      }
      tmp$ret$2 = true;
    }
    tmp_0 = tmp$ret$2;
  } else {
    tmp_0 = false;
  }
  return tmp_0;
}
function recoverFrameEvidenceViews$straightSupport(profile, limit) {
  var valid = new Int32Array(profile.length);
  var n = 0;
  var inductionVariable = 0;
  var last = profile.length - 1 | 0;
  if (inductionVariable <= last)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var containsArg = profile[index];
      if (0 <= containsArg ? containsArg < limit : false) {
        var _unary__edvuaz = n;
        n = _unary__edvuaz + 1 | 0;
        valid[_unary__edvuaz] = index;
      }
    }
     while (inductionVariable <= last);
  if (n < 12)
    return 0;
  // Inline function 'kotlin.intArrayOf' call
  var leftFractions = new Int32Array([0, 12, 25, 38, 50]);
  // Inline function 'kotlin.intArrayOf' call
  var rightFractions = new Int32Array([50, 62, 75, 88, 100]);
  var best = 0;
  var inductionVariable_0 = 0;
  var last_0 = leftFractions.length;
  while (inductionVariable_0 < last_0) {
    var fractionA = leftFractions[inductionVariable_0];
    inductionVariable_0 = inductionVariable_0 + 1 | 0;
    var inductionVariable_1 = 0;
    var last_1 = rightFractions.length;
    $l$loop_0: while (inductionVariable_1 < last_1) {
      var fractionB = rightFractions[inductionVariable_1];
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      var a = valid[imul_0(n - 1 | 0, fractionA) / 100 | 0];
      var b = valid[imul_0(n - 1 | 0, fractionB) / 100 | 0];
      if (b <= a)
        continue $l$loop_0;
      var slope = (profile[b] - profile[a] | 0) / (b - a | 0);
      // Inline function 'kotlin.math.abs' call
      if (Math.abs(slope) > 0.35)
        continue $l$loop_0;
      var matches = 0;
      var inductionVariable_2 = 0;
      var last_2 = n;
      if (inductionVariable_2 < last_2)
        do {
          var i = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + 1 | 0;
          var k = valid[i];
          var projected = profile[a] + (k - a | 0) * slope;
          // Inline function 'kotlin.math.abs' call
          var x = profile[k] - projected;
          if (Math.abs(x) <= 2.5) {
            matches = matches + 1 | 0;
          }
        }
         while (inductionVariable_2 < last_2);
      var tmp0 = best;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_0 = imul_0(matches, 100) / n | 0;
      best = Math.max(tmp0, b_0);
      if (best >= 94)
        return best;
    }
  }
  return best;
}
function recoverFrameEvidenceViews$intersectArea(a, b) {
  var tmp0 = a.right_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = b.right_1;
  var tmp = Math.min(tmp0, b_0);
  var tmp0_0 = a.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = b.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = tmp - Math.max(tmp0_0, b_1) | 0;
  var dx = Math.max(0, b_2);
  var tmp0_1 = a.bottom_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_3 = b.bottom_1;
  var tmp_0 = Math.min(tmp0_1, b_3);
  var tmp0_2 = a.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_4 = b.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_5 = tmp_0 - Math.max(tmp0_2, b_4) | 0;
  var dy = Math.max(0, b_5);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(dx);
  return multiply(this_0, fromInt(dy));
}
function isIllustratedPromotionalBanner$black($grayscale, $width, x, y) {
  return ($grayscale[imul_0(y, $width) + x | 0] & 255) < 140;
}
function isIllustratedPromotionalBanner$blackFraction($height, $width, $grayscale, firstPercent, lastPercent) {
  var dark = 0;
  var count = 0;
  var y0 = imul_0($height, firstPercent) / 100 | 0;
  var y1 = imul_0($height, lastPercent) / 100 | 0;
  var progression = step(until(y0, y1), 2);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var progression_0 = step(until(0, $width), 2);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          count = count + 1 | 0;
          if (isIllustratedPromotionalBanner$black($grayscale, $width, x, y)) {
            dark = dark + 1 | 0;
          }
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  return count === 0 ? 0.0 : dark / count;
}
function detect$fallback($trace, whole, why) {
  if ($trace == null)
    null;
  else
    $trace(new PanelDebugEvent('page', whole, 'fallback', why));
  return new PanelPlan(listOf(whole), true, why);
}
function recoverPairedSlantedFramedRows$illustrated($height, $width, $gray, top, bottom) {
  if (top < 0 || bottom > $height || (bottom - top | 0) < (imul_0($height, 8) / 100 | 0))
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = (bottom - top | 0) / 80 | 0;
  var dy = Math.max(2, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = $width / 100 | 0;
  var dx = Math.max(2, b_0);
  var columnInk = booleanArray((($width + dx | 0) - 1 | 0) / dx | 0);
  var rowsWithInk = 0;
  var sampledRows = 0;
  var darkInk = 0;
  var lightPaper = 0;
  var total = 0;
  var progression = step(until(top, bottom), dy);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var rowInk = 0;
      var col = 0;
      var progression_0 = step(until(0, $width), dx);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          total = total + 1 | 0;
          var value = $gray[imul_0(y, $width) + x | 0] & 255;
          if (value < 160) {
            darkInk = darkInk + 1 | 0;
            rowInk = rowInk + 1 | 0;
            columnInk[col] = true;
          }
          if (value >= 230) {
            lightPaper = lightPaper + 1 | 0;
          }
          col = col + 1 | 0;
        }
         while (!(x === last_0));
      if (rowInk > 0) {
        rowsWithInk = rowsWithInk + 1 | 0;
      }
      sampledRows = sampledRows + 1 | 0;
    }
     while (!(y === last));
  var tmp;
  if (total > 0 && imul_0(darkInk, 100) >= imul_0(total, 10) && imul_0(lightPaper, 100) >= imul_0(total, 15) && imul_0(rowsWithInk, 100) >= imul_0(sampledRows, 45)) {
    // Inline function 'kotlin.collections.count' call
    var count = 0;
    var inductionVariable_1 = 0;
    var last_1 = columnInk.length;
    while (inductionVariable_1 < last_1) {
      var element = columnInk[inductionVariable_1];
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      if (element) {
        count = count + 1 | 0;
      }
    }
    var tmp$ret$3 = count;
    tmp = imul_0(tmp$ret$3, 100) >= imul_0(columnInk.length, 40);
  } else {
    tmp = false;
  }
  return tmp;
}
function recoverSlantedHorizontalRails$value($gray, $width, x, atY) {
  return $gray[imul_0(atY, $width) + x | 0] & 255;
}
function recoverSlantedHorizontalRails$illustrated($height, $width, $gray, innerTop, innerBottom) {
  if ((innerBottom - innerTop | 0) < (imul_0($height, 10) / 100 | 0))
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = (innerBottom - innerTop | 0) / 80 | 0;
  var dy = Math.max(2, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = $width / 100 | 0;
  var dx = Math.max(2, b_0);
  var xInk = booleanArray((($width + dx | 0) - 1 | 0) / dx | 0);
  var rowsWithInk = 0;
  var dark = 0;
  var total = 0;
  var rowIndex = 0;
  var progression = step(until(innerTop, innerBottom), dy);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var rowDark = 0;
      var colIndex = 0;
      var progression_0 = step(until(0, $width), dx);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          total = total + 1 | 0;
          if (($gray[imul_0(y, $width) + x | 0] & 255) < 220) {
            dark = dark + 1 | 0;
            rowDark = rowDark + 1 | 0;
            xInk[colIndex] = true;
          }
          colIndex = colIndex + 1 | 0;
        }
         while (!(x === last_0));
      if (rowDark > 0) {
        rowsWithInk = rowsWithInk + 1 | 0;
      }
      rowIndex = rowIndex + 1 | 0;
    }
     while (!(y === last));
  var tmp;
  if (total > 0 && imul_0(dark, 100) >= imul_0(total, 10) && imul_0(rowsWithInk, 100) >= imul_0(rowIndex, 45)) {
    // Inline function 'kotlin.collections.count' call
    var count = 0;
    var inductionVariable_1 = 0;
    var last_1 = xInk.length;
    while (inductionVariable_1 < last_1) {
      var element = xInk[inductionVariable_1];
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      if (element) {
        count = count + 1 | 0;
      }
    }
    var tmp$ret$3 = count;
    tmp = imul_0(tmp$ret$3, 100) >= imul_0(xInk.length, 40);
  } else {
    tmp = false;
  }
  return tmp;
}
function recoverSlantedPaleGutter$brightness($grayscale, $width, x, y) {
  return $grayscale[imul_0(y, $width) + x | 0] & 255;
}
function detectRows$fallback($trace, whole, reason) {
  if ($trace == null)
    null;
  else
    $trace(new PanelDebugEvent('page', whole, 'fallback', reason));
  return new PanelPlan(listOf(whole), true, reason);
}
function PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate(box, sides) {
  this.box_1 = box;
  this.sides_1 = sides;
}
protoOf(PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate).toString = function () {
  return 'FrameCandidate(box=' + this.box_1.toString() + ', sides=' + this.sides_1 + ')';
};
protoOf(PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate).hashCode = function () {
  var result = this.box_1.hashCode();
  result = imul_0(result, 31) + this.sides_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate))
    return false;
  if (!this.box_1.equals(other.box_1))
    return false;
  if (!(this.sides_1 === other.sides_1))
    return false;
  return true;
};
function PanelDetectionCore$recoverFrameEvidenceViews$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.top_1;
  var tmp$ret$1 = b.top_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$recoverFrameEvidenceViews$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.left_1;
      var tmp$ret$1 = b.left_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$recoverFrameEvidenceViews$lambda_1(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.left_1;
  var tmp$ret$1 = a.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$recoverFrameEvidenceViews$lambda_2(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.left_1;
  var tmp$ret$1 = b.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$detect$lambda($output) {
  return function (a, b) {
    // Inline function 'kotlin.comparisons.compareValuesBy' call
    var tmp = $output.get_c1px32_k$(a).left_1;
    var tmp$ret$1 = $output.get_c1px32_k$(b).left_1;
    return compareValues(tmp, tmp$ret$1);
  };
}
function PanelDetectionCore$recoverPairedSlantedFramedRows$Rail(center, tilt, halfTravel, score) {
  this.center_1 = center;
  this.tilt_1 = tilt;
  this.halfTravel_1 = halfTravel;
  this.score_1 = score;
}
protoOf(PanelDetectionCore$recoverPairedSlantedFramedRows$Rail).toString = function () {
  return 'Rail(center=' + this.center_1 + ', tilt=' + this.tilt_1 + ', halfTravel=' + this.halfTravel_1 + ', score=' + this.score_1 + ')';
};
protoOf(PanelDetectionCore$recoverPairedSlantedFramedRows$Rail).hashCode = function () {
  var result = this.center_1;
  result = imul_0(result, 31) + this.tilt_1 | 0;
  result = imul_0(result, 31) + this.halfTravel_1 | 0;
  result = imul_0(result, 31) + this.score_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$recoverPairedSlantedFramedRows$Rail).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$recoverPairedSlantedFramedRows$Rail))
    return false;
  if (!(this.center_1 === other.center_1))
    return false;
  if (!(this.tilt_1 === other.tilt_1))
    return false;
  if (!(this.halfTravel_1 === other.halfTravel_1))
    return false;
  if (!(this.score_1 === other.score_1))
    return false;
  return true;
};
function PanelDetectionCore$recoverPairedSlantedFramedRows$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.score_1;
  var tmp$ret$1 = a.score_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$recoverPairedSlantedFramedRows$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = abs_0(b.tilt_1);
      var tmp$ret$1 = abs_0(a.tilt_1);
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$recoverPairedSlantedFramedRows$lambda_1($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.center_1;
      var tmp$ret$1 = b.center_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$recoverSlantedHorizontalRails$Rail($width, center, tiltPercent, score) {
  this.$width_1 = $width;
  this.center_1 = center;
  this.tiltPercent_1 = tiltPercent;
  this.score_1 = score;
}
protoOf(PanelDetectionCore$recoverSlantedHorizontalRails$Rail).get_halfTravel_qr3f4a_k$ = function () {
  return (imul_0(this.$width_1, abs_0(this.tiltPercent_1)) + 199 | 0) / 200 | 0;
};
protoOf(PanelDetectionCore$recoverSlantedHorizontalRails$Rail).toString = function () {
  return 'Rail(center=' + this.center_1 + ', tiltPercent=' + this.tiltPercent_1 + ', score=' + this.score_1 + ')';
};
protoOf(PanelDetectionCore$recoverSlantedHorizontalRails$Rail).hashCode = function () {
  var result = this.center_1;
  result = imul_0(result, 31) + this.tiltPercent_1 | 0;
  result = imul_0(result, 31) + this.score_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$recoverSlantedHorizontalRails$Rail).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$recoverSlantedHorizontalRails$Rail))
    return false;
  if (!(this.center_1 === other.center_1))
    return false;
  if (!(this.tiltPercent_1 === other.tiltPercent_1))
    return false;
  if (!(this.score_1 === other.score_1))
    return false;
  return true;
};
function PanelDetectionCore$recoverSlantedHorizontalRails$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.score_1;
  var tmp$ret$1 = a.score_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$recoverSlantedHorizontalRails$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.center_1;
      var tmp$ret$1 = b.center_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelDetectionCore$recoverSlantedHorizontalRails$lambda_1(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.center_1;
  var tmp$ret$1 = b.center_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$recoverSlantedPaleGutter$Candidate(top, bottom, adjacentRows) {
  this.top_1 = top;
  this.bottom_1 = bottom;
  this.adjacentRows_1 = adjacentRows;
}
protoOf(PanelDetectionCore$recoverSlantedPaleGutter$Candidate).toString = function () {
  return 'Candidate(top=' + this.top_1 + ', bottom=' + this.bottom_1 + ', adjacentRows=' + this.adjacentRows_1 + ')';
};
protoOf(PanelDetectionCore$recoverSlantedPaleGutter$Candidate).hashCode = function () {
  var result = this.top_1;
  result = imul_0(result, 31) + this.bottom_1 | 0;
  result = imul_0(result, 31) + this.adjacentRows_1 | 0;
  return result;
};
protoOf(PanelDetectionCore$recoverSlantedPaleGutter$Candidate).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof PanelDetectionCore$recoverSlantedPaleGutter$Candidate))
    return false;
  if (!(this.top_1 === other.top_1))
    return false;
  if (!(this.bottom_1 === other.bottom_1))
    return false;
  if (!(this.adjacentRows_1 === other.adjacentRows_1))
    return false;
  return true;
};
function PanelDetectionCore$coalesceSparsePageEdgeStrip$touchesAndCovers$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.left_1;
  var tmp$ret$1 = b.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore$consolidateShallowDialogueStrip$coversWidth$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.left_1;
  var tmp$ret$1 = b.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelDetectionCore() {
  this.MAX_THUMB_PIXELS_1 = 1048576;
  this.MAX_PANELS_1 = 32;
  this.WHITE_1 = 247;
  this.INK_1 = 220;
}
protoOf(PanelDetectionCore).coalesceShallowSameColumnFragment_5sqcjy_k$ = function (width, height, gray, panels, trace) {
  if (width < 160 || height < 320 || !(gray.length === imul_0(width, height)) || panels.get_size_woubt6_k$() < 2)
    return panels;
  var result = toMutableList(panels);
  var i = 0;
  $l$loop_0: while ((i + 1 | 0) < result.get_size_woubt6_k$()) {
    var a = result.get_c1px32_k$(i);
    var b = result.get_c1px32_k$(i + 1 | 0);
    var tmp;
    if (!(a.left_1 === b.left_1) || !(a.right_1 === b.right_1) || a.get_width_j0q4yl_k$() <= 0 || b.get_height_e7t92o_k$() <= 0 || a.get_height_e7t92o_k$() <= 0 || !(a.bottom_1 === b.top_1)) {
      tmp = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_0 = fromInt(a.get_width_j0q4yl_k$());
      var tmp_0 = multiply(this_0, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_1 = fromInt(width);
      var tmp$ret$1 = multiply(this_1, fromInt(60));
      tmp = compare(tmp_0, tmp$ret$1) > 0;
    }
    if (tmp) {
      i = i + 1 | 0;
      continue $l$loop_0;
    }
    var tmp0 = a.get_height_e7t92o_k$();
    // Inline function 'kotlin.comparisons.minOf' call
    var b_0 = b.get_height_e7t92o_k$();
    var small = Math.min(tmp0, b_0);
    var combined = a.get_height_e7t92o_k$() + b.get_height_e7t92o_k$() | 0;
    var tmp_1;
    var tmp_2;
    var tmp_3;
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(small);
    var tmp_4 = multiply(this_2, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(height);
    var tmp$ret$4 = multiply(this_3, fromInt(6));
    if (compare(tmp_4, tmp$ret$4) > 0) {
      tmp_3 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_4 = fromInt(small);
      var tmp_5 = multiply(this_4, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_5 = fromInt(a.get_width_j0q4yl_k$());
      var tmp$ret$6 = multiply(this_5, fromInt(25));
      tmp_3 = compare(tmp_5, tmp$ret$6) > 0;
    }
    if (tmp_3) {
      tmp_2 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_6 = fromInt(small);
      var tmp$ret$7 = multiply(this_6, fromInt(4));
      tmp_2 = compare(tmp$ret$7, fromInt(combined)) > 0;
    }
    if (tmp_2) {
      tmp_1 = true;
    } else {
      tmp_1 = coalesceShallowSameColumnFragment$strongHorizontalFrame(height, gray, width, a.left_1, a.right_1, a.bottom_1);
    }
    if (tmp_1) {
      i = i + 1 | 0;
      continue $l$loop_0;
    }
    var whole = new PageRegion(a.left_1, a.top_1, a.right_1, b.bottom_1);
    result.set_82063s_k$(i, whole);
    result.removeAt_6niowx_k$(i + 1 | 0);
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('bubble-fragment', whole, 'absorb', 'shallow same-column speech/art fragment attached to its panel'));
    if (i > 0) {
      i = i - 1 | 0;
    }
  }
  return result;
};
protoOf(PanelDetectionCore).coalesceSparsePageEdgeStrip_na677m_k$ = function (width, height, gray, panels, trace) {
  if (width < 160 || height < 320 || !(gray.length === imul_0(width, height)) || panels.get_size_woubt6_k$() < 2)
    return panels;
  var result = toMutableList(panels);
  var _iterator__ex2g4s = listOf_0([true, false]).iterator_jk1svi_k$();
  $l$loop_1: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var top = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$3;
    $l$block: {
      // Inline function 'kotlin.collections.indexOfFirst' call
      var index = 0;
      var _iterator__ex2g4s_0 = result.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var item = _iterator__ex2g4s_0.next_20eer_k$();
        var tmp;
        if (item.left_1 === 0 && item.right_1 === width && (top ? item.top_1 === 0 : item.bottom_1 === height)) {
          // Inline function 'kotlin.Long.times' call
          var this_0 = fromInt(item.get_height_e7t92o_k$());
          var tmp_0 = multiply(this_0, fromInt(100));
          // Inline function 'kotlin.Long.times' call
          var this_1 = fromInt(height);
          var tmp$ret$1 = multiply(this_1, fromInt(8));
          tmp = compare(tmp_0, tmp$ret$1) <= 0;
        } else {
          tmp = false;
        }
        if (tmp) {
          tmp$ret$3 = index;
          break $l$block;
        }
        index = index + 1 | 0;
      }
      tmp$ret$3 = -1;
    }
    var idx = tmp$ret$3;
    if (idx < 0)
      continue $l$loop_1;
    var strip = result.get_c1px32_k$(idx);
    if (!coalesceSparsePageEdgeStrip$qualifies(width, height, gray, strip, top))
      continue $l$loop_1;
    var boundary = top ? strip.bottom_1 : strip.top_1;
    // Inline function 'kotlin.collections.filter' call
    var tmp0 = get_indices(result);
    // Inline function 'kotlin.collections.filterTo' call
    var destination = ArrayList_init_$Create$();
    var inductionVariable = tmp0.first_1;
    var last = tmp0.last_1;
    if (inductionVariable <= last)
      do {
        var element = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        var i = element;
        if (!(i === idx) && (top ? result.get_c1px32_k$(i).top_1 === boundary : result.get_c1px32_k$(i).bottom_1 === boundary)) {
          destination.add_utx5q5_k$(element);
        }
      }
       while (!(element === last));
    var neighbors = destination;
    // Inline function 'kotlin.collections.map' call
    // Inline function 'kotlin.collections.mapTo' call
    var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(neighbors, 10));
    var _iterator__ex2g4s_1 = neighbors.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
      var item_0 = _iterator__ex2g4s_1.next_20eer_k$();
      var tmp$ret$7 = result.get_c1px32_k$(item_0);
      destination_0.add_utx5q5_k$(tmp$ret$7);
    }
    if (!coalesceSparsePageEdgeStrip$touchesAndCovers(height, width, destination_0))
      continue $l$loop_1;
    var _iterator__ex2g4s_2 = neighbors.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
      var i_0 = _iterator__ex2g4s_2.next_20eer_k$();
      var r = result.get_c1px32_k$(i_0);
      result.set_82063s_k$(i_0, top ? r.copy$default_3bk1ze_k$(VOID, 0) : r.copy$default_3bk1ze_k$(VOID, VOID, VOID, height));
    }
    result.removeAt_6niowx_k$(idx);
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('sparse-page-edge', strip, 'absorb', 'low-ink scan edge joined into adjoining panel(s); all pixels retained'));
  }
  return result;
};
protoOf(PanelDetectionCore).consolidateShallowDialogueStrip_9419xe_k$ = function (width, height, gray, rows, panels, rightToLeft, trace) {
  if (rows.get_size_woubt6_k$() < 3 || panels.get_size_woubt6_k$() < 8 || !(gray.length === imul_0(width, height)))
    return panels;
  var result = toMutableList(panels);
  var inductionVariable = 1;
  var last = get_lastIndex_2(rows);
  if (inductionVariable < last)
    $l$loop_5: do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var above = rows.get_c1px32_k$(i - 1 | 0);
      var strip = rows.get_c1px32_k$(i);
      var below = rows.get_c1px32_k$(i + 1 | 0);
      var tmp;
      var tmp_0;
      var tmp_1;
      if (!(above.bottom_1 === strip.top_1) || !(strip.bottom_1 === below.top_1)) {
        tmp_1 = true;
      } else {
        var tmp_2 = strip.get_height_e7t92o_k$();
        // Inline function 'kotlin.comparisons.maxOf' call
        var b = imul_0(height, 6) / 100 | 0;
        tmp_1 = tmp_2 > Math.max(48, b);
      }
      if (tmp_1) {
        tmp_0 = true;
      } else {
        var tmp_3 = above.get_height_e7t92o_k$();
        // Inline function 'kotlin.comparisons.maxOf' call
        var b_0 = height / 10 | 0;
        tmp_0 = tmp_3 > Math.max(80, b_0);
      }
      if (tmp_0) {
        tmp = true;
      } else {
        tmp = below.get_height_e7t92o_k$() < imul_0(strip.get_height_e7t92o_k$(), 2);
      }
      if (tmp)
        continue $l$loop_5;
      var top = consolidateShallowDialogueStrip$slices(result, above);
      var center = consolidateShallowDialogueStrip$slices(result, strip);
      var bottom = consolidateShallowDialogueStrip$slices(result, below);
      var tmp_4;
      var tmp_5;
      var tmp_6;
      var tmp_7;
      var tmp_8;
      if (!(top.get_size_woubt6_k$() === 2)) {
        tmp_8 = true;
      } else {
        var containsArg = center.get_size_woubt6_k$();
        tmp_8 = !(3 <= containsArg ? containsArg <= 6 : false);
      }
      if (tmp_8) {
        tmp_7 = true;
      } else {
        tmp_7 = !(bottom.get_size_woubt6_k$() === 2);
      }
      if (tmp_7) {
        tmp_6 = true;
      } else {
        tmp_6 = !consolidateShallowDialogueStrip$coversWidth(width, top);
      }
      if (tmp_6) {
        tmp_5 = true;
      } else {
        tmp_5 = !consolidateShallowDialogueStrip$coversWidth(width, center);
      }
      if (tmp_5) {
        tmp_4 = true;
      } else {
        tmp_4 = !consolidateShallowDialogueStrip$coversWidth(width, bottom);
      }
      if (tmp_4)
        continue $l$loop_5;
      var tmp$ret$2;
      $l$block_0: {
        // Inline function 'kotlin.collections.minByOrNull' call
        var iterator = top.iterator_jk1svi_k$();
        if (!iterator.hasNext_bitz1p_k$()) {
          tmp$ret$2 = null;
          break $l$block_0;
        }
        var minElem = iterator.next_20eer_k$();
        if (!iterator.hasNext_bitz1p_k$()) {
          tmp$ret$2 = minElem;
          break $l$block_0;
        }
        var minValue = minElem.left_1;
        do {
          var e = iterator.next_20eer_k$();
          var v = e.left_1;
          if (compareTo(minValue, v) > 0) {
            minElem = e;
            minValue = v;
          }
        }
         while (iterator.hasNext_bitz1p_k$());
        tmp$ret$2 = minElem;
      }
      var topSeam = ensureNotNull(tmp$ret$2).right_1;
      var tmp$ret$5;
      $l$block_2: {
        // Inline function 'kotlin.collections.minByOrNull' call
        var iterator_0 = bottom.iterator_jk1svi_k$();
        if (!iterator_0.hasNext_bitz1p_k$()) {
          tmp$ret$5 = null;
          break $l$block_2;
        }
        var minElem_0 = iterator_0.next_20eer_k$();
        if (!iterator_0.hasNext_bitz1p_k$()) {
          tmp$ret$5 = minElem_0;
          break $l$block_2;
        }
        var minValue_0 = minElem_0.left_1;
        do {
          var e_0 = iterator_0.next_20eer_k$();
          var v_0 = e_0.left_1;
          if (compareTo(minValue_0, v_0) > 0) {
            minElem_0 = e_0;
            minValue_0 = v_0;
          }
        }
         while (iterator_0.hasNext_bitz1p_k$());
        tmp$ret$5 = minElem_0;
      }
      var bottomSeam = ensureNotNull(tmp$ret$5).right_1;
      var tmp_9 = abs_0(topSeam - bottomSeam | 0);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_1 = width / 25 | 0;
      if (tmp_9 > Math.max(8, b_1))
        continue $l$loop_5;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_2 = width / 180 | 0;
      var radius = Math.max(2, b_2);
      // Inline function 'kotlin.comparisons.minOf' call
      var tmp$ret$10 = Math.min(topSeam, bottomSeam);
      var firstX = coerceAtLeast(tmp$ret$10 - radius | 0, 1);
      // Inline function 'kotlin.comparisons.maxOf' call
      var tmp$ret$11 = Math.max(topSeam, bottomSeam);
      var lastX = coerceAtMost_0(tmp$ret$11 + radius | 0, width - 2 | 0);
      var combinedTop = above.top_1;
      var combinedBottom = below.bottom_1;
      var span = combinedBottom - combinedTop | 0;
      var safestX = -1;
      var lowestInk = 2147483647;
      var inductionVariable_0 = firstX;
      if (inductionVariable_0 <= lastX)
        $l$loop_2: do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var ink = 0;
          var pale = 0;
          var continuousDark = 0;
          var longestDark = 0;
          var inductionVariable_1 = combinedTop;
          if (inductionVariable_1 < combinedBottom)
            do {
              var y = inductionVariable_1;
              inductionVariable_1 = inductionVariable_1 + 1 | 0;
              var value = gray[imul_0(y, width) + x | 0] & 255;
              if (value < 220) {
                ink = ink + 1 | 0;
              }
              if (value >= 240) {
                pale = pale + 1 | 0;
              }
              continuousDark = value < 180 ? continuousDark + 1 | 0 : 0;
              var tmp0 = longestDark;
              // Inline function 'kotlin.comparisons.maxOf' call
              var b_3 = continuousDark;
              longestDark = Math.max(tmp0, b_3);
            }
             while (inductionVariable_1 < combinedBottom);
          var tmp_10;
          if (imul_0(ink, 100) > imul_0(span, 8) || imul_0(pale, 100) < imul_0(span, 80)) {
            tmp_10 = true;
          } else {
            var tmp_11 = longestDark;
            // Inline function 'kotlin.comparisons.maxOf' call
            var b_4 = span / 40 | 0;
            tmp_10 = tmp_11 >= Math.max(4, b_4);
          }
          if (tmp_10)
            continue $l$loop_2;
          if (ink < lowestInk || (ink === lowestInk && abs_0((imul_0(x, 2) - topSeam | 0) - bottomSeam | 0) < abs_0((imul_0(safestX, 2) - topSeam | 0) - bottomSeam | 0))) {
            lowestInk = ink;
            safestX = x;
          }
        }
         while (!(x === lastX));
      if (safestX < 0)
        continue $l$loop_5;
      var tmp$ret$15;
      $l$block_3: {
        // Inline function 'kotlin.collections.indexOfFirst' call
        var index = 0;
        var _iterator__ex2g4s = result.iterator_jk1svi_k$();
        while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
          var item = _iterator__ex2g4s.next_20eer_k$();
          if (item.top_1 === above.top_1 && item.bottom_1 === above.bottom_1) {
            tmp$ret$15 = index;
            break $l$block_3;
          }
          index = index + 1 | 0;
        }
        tmp$ret$15 = -1;
      }
      var start = tmp$ret$15;
      var count = (top.get_size_woubt6_k$() + center.get_size_woubt6_k$() | 0) + bottom.get_size_woubt6_k$() | 0;
      if (start < 0 || (start + count | 0) > result.get_size_woubt6_k$())
        continue $l$loop_5;
      var expected = listOf_0([above, strip, below]);
      var actual = result.subList_xle3r2_k$(start, start + count | 0);
      // Inline function 'kotlin.collections.map' call
      // Inline function 'kotlin.collections.mapTo' call
      var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(actual, 10));
      var _iterator__ex2g4s_0 = actual.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var item_0 = _iterator__ex2g4s_0.next_20eer_k$();
        var tmp$ret$17;
        $l$block_4: {
          // Inline function 'kotlin.collections.indexOfFirst' call
          var index_0 = 0;
          var _iterator__ex2g4s_1 = expected.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
            var item_1 = _iterator__ex2g4s_1.next_20eer_k$();
            if (item_1.top_1 === item_0.top_1 && item_1.bottom_1 === item_0.bottom_1) {
              tmp$ret$17 = index_0;
              break $l$block_4;
            }
            index_0 = index_0 + 1 | 0;
          }
          tmp$ret$17 = -1;
        }
        var tmp$ret$18 = tmp$ret$17;
        destination.add_utx5q5_k$(tmp$ret$18);
      }
      // Inline function 'kotlin.let' call
      var tmp_12;
      var tmp$ret$21;
      $l$block_6: {
        // Inline function 'kotlin.collections.any' call
        var tmp_13;
        if (isInterface(destination, Collection)) {
          tmp_13 = destination.isEmpty_y1axqb_k$();
        } else {
          tmp_13 = false;
        }
        if (tmp_13) {
          tmp$ret$21 = false;
          break $l$block_6;
        }
        var _iterator__ex2g4s_2 = destination.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
          var element = _iterator__ex2g4s_2.next_20eer_k$();
          if (element < 0) {
            tmp$ret$21 = true;
            break $l$block_6;
          }
        }
        tmp$ret$21 = false;
      }
      if (tmp$ret$21) {
        tmp_12 = true;
      } else {
        tmp_12 = !equals(destination, sorted(destination));
      }
      if (tmp_12)
        continue $l$loop_5;
      var left = new PageRegion(0, combinedTop, safestX, combinedBottom);
      var right = new PageRegion(safestX, combinedTop, width, combinedBottom);
      result.subList_xle3r2_k$(start, start + count | 0).clear_j9egeb_k$();
      result.addAll_h0epyi_k$(start, rightToLeft ? listOf_0([right, left]) : listOf_0([left, right]));
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', new PageRegion(0, combinedTop, width, combinedBottom), 'coalesce', 'shallow dialogue strip joined into two aligned story columns'));
    }
     while (inductionVariable < last);
  return result;
};
protoOf(PanelDetectionCore).recoverOverlappingRowViews_9c5ae4_k$ = function (width, height, gray, rightToLeft, trace) {
  var tmp;
  var tmp_0;
  var tmp_1;
  var tmp_2;
  if (!(160 <= width ? width <= 1024 : false) || !(320 <= height ? height <= 1024 : false)) {
    tmp_2 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(height));
    tmp_2 = compare(tmp$ret$0, new Long(1048576, 0)) > 0;
  }
  if (tmp_2) {
    tmp_1 = true;
  } else {
    tmp_1 = !(gray.length === imul_0(width, height));
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(height);
    var tmp_3 = multiply(this_1, fromInt(10));
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(width);
    var tmp$ret$2 = multiply(this_2, fromInt(11));
    tmp_0 = compare(tmp_3, tmp$ret$2) < 0;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(height);
    var tmp_4 = multiply(this_3, fromInt(10));
    // Inline function 'kotlin.Long.times' call
    var this_4 = fromInt(width);
    var tmp$ret$4 = multiply(this_4, fromInt(25));
    tmp = compare(tmp_4, tmp$ret$4) > 0;
  }
  if (tmp)
    return null;
  var windows = listOf_0([new PageRegion(0, 0, width, imul_0(height, 40) / 100 | 0), new PageRegion(0, imul_0(height, 30) / 100 | 0, width, imul_0(height, 70) / 100 | 0), new PageRegion(0, imul_0(height, 60) / 100 | 0, width, height)]);
  var tmp$ret$5;
  $l$block_0: {
    // Inline function 'kotlin.collections.any' call
    var tmp_5;
    if (isInterface(windows, Collection)) {
      tmp_5 = windows.isEmpty_y1axqb_k$();
    } else {
      tmp_5 = false;
    }
    if (tmp_5) {
      tmp$ret$5 = false;
      break $l$block_0;
    }
    var _iterator__ex2g4s = windows.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (element.get_height_e7t92o_k$() < 90) {
        tmp$ret$5 = true;
        break $l$block_0;
      }
    }
    tmp$ret$5 = false;
  }
  if (tmp$ret$5)
    return null;
  var _iterator__ex2g4s_0 = windows.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var row = _iterator__ex2g4s_0.next_20eer_k$();
    var ink = 0;
    var pale = 0;
    var edge = 0;
    var samples = 0;
    var progression = step(until(row.top_1, row.bottom_1), 3);
    var inductionVariable = progression.first_1;
    var last = progression.last_1;
    var step_0 = progression.step_1;
    if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
      do {
        var y = inductionVariable;
        inductionVariable = inductionVariable + step_0 | 0;
        var offset = imul_0(y, width);
        var progression_0 = step(until(0, width - 3 | 0), 3);
        var inductionVariable_0 = progression_0.first_1;
        var last_0 = progression_0.last_1;
        var step_1 = progression_0.step_1;
        if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
          do {
            var x = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + step_1 | 0;
            var v = gray[offset + x | 0] & 255;
            var next = gray[(offset + x | 0) + 3 | 0] & 255;
            if (v < 180) {
              ink = ink + 1 | 0;
            }
            if (v >= 220) {
              pale = pale + 1 | 0;
            }
            if (abs_0(v - next | 0) >= 55) {
              edge = edge + 1 | 0;
            }
            samples = samples + 1 | 0;
          }
           while (!(x === last_0));
      }
       while (!(y === last));
    var tmp_6;
    var tmp_7;
    var tmp_8;
    var tmp_9;
    if (samples === 0) {
      tmp_9 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_5 = fromInt(ink);
      var tmp_10 = multiply(this_5, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_6 = fromInt(samples);
      var tmp$ret$8 = multiply(this_6, fromInt(14));
      tmp_9 = compare(tmp_10, tmp$ret$8) < 0;
    }
    if (tmp_9) {
      tmp_8 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_7 = fromInt(ink);
      var tmp_11 = multiply(this_7, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_8 = fromInt(samples);
      var tmp$ret$10 = multiply(this_8, fromInt(72));
      tmp_8 = compare(tmp_11, tmp$ret$10) > 0;
    }
    if (tmp_8) {
      tmp_7 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_9 = fromInt(pale);
      var tmp_12 = multiply(this_9, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_10 = fromInt(samples);
      var tmp$ret$12 = multiply(this_10, fromInt(20));
      tmp_7 = compare(tmp_12, tmp$ret$12) < 0;
    }
    if (tmp_7) {
      tmp_6 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_11 = fromInt(edge);
      var tmp_13 = multiply(this_11, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_12 = fromInt(samples);
      var tmp$ret$14 = multiply(this_12, fromInt(8));
      tmp_6 = compare(tmp_13, tmp$ret$14) < 0;
    }
    if (tmp_6) {
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('overlap-rescue', row, 'reject', 'low contrast, low illustration or splash-like section'));
      return null;
    }
  }
  var detector = new Detector(width, height, gray, trace);
  // Inline function 'kotlin.collections.mutableListOf' call
  var views = ArrayList_init_$Create$();
  var _iterator__ex2g4s_1 = windows.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
    var row_0 = _iterator__ex2g4s_1.next_20eer_k$();
    var column = detector.fallbackCleanColumn_mahumq_k$(row_0);
    if (!(column == null)) {
      var left = row_0.copy$default_3bk1ze_k$(VOID, VOID, column);
      var right = row_0.copy$default_3bk1ze_k$(column);
      views.addAll_h3ej1q_k$(rightToLeft ? listOf_0([right, left]) : listOf_0([left, right]));
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('overlap-rescue', row_0, 'column', 'two validated columns inside protected overlapping row'));
    } else {
      views.add_utx5q5_k$(row_0);
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('overlap-rescue', row_0, 'keep', 'overlapping row retained; no safe inner panel boundary'));
    }
  }
  return views;
};
protoOf(PanelDetectionCore).recoverFrameEvidenceViews_hwe2g9_k$ = function (width, height, gray, rightToLeft, trace) {
  var tmp;
  var tmp_0;
  if (!(160 <= width ? width <= 1024 : false) || !(240 <= height ? height <= 1024 : false) || compare(fromInt(height), multiply(fromInt(width), new Long(3, 0))) > 0) {
    tmp_0 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(height));
    tmp_0 = compare(tmp$ret$0, new Long(1048576, 0)) > 0;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    tmp = !(gray.length === imul_0(width, height));
  }
  if (tmp)
    return null;
  var w = width / 2 | 0;
  var h = height / 2 | 0;
  var size = imul_0(w, h);
  if (w < 80 || h < 120)
    return null;
  var thumbnail = new Int32Array(size);
  var histogram = new Int32Array(256);
  var ringSamples = 0;
  var inductionVariable = 0;
  if (inductionVariable < h)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = 0;
      if (inductionVariable_0 < w)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var sourceX = imul_0(x, 2);
          var sourceY = imul_0(y, 2);
          var idx = imul_0(sourceY, width) + sourceX | 0;
          var value = (((((gray[idx] & 255) + (gray[idx + 1 | 0] & 255) | 0) + (gray[idx + width | 0] & 255) | 0) + (gray[(idx + width | 0) + 1 | 0] & 255) | 0) + 2 | 0) / 4 | 0;
          thumbnail[imul_0(y, w) + x | 0] = value;
          if (x < 8 || y < 8 || x >= (w - 8 | 0) || y >= (h - 8 | 0)) {
            histogram[value] = histogram[value] + 1 | 0;
            ringSamples = ringSamples + 1 | 0;
          }
        }
         while (inductionVariable_0 < w);
    }
     while (inductionVariable < h);
  var cumulative = 0;
  var background = 255;
  var inductionVariable_1 = 0;
  if (inductionVariable_1 <= 255)
    $l$loop: do {
      var value_0 = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      cumulative = cumulative + histogram[value_0] | 0;
      if (imul_0(cumulative, 2) >= ringSamples) {
        background = value_0;
        break $l$loop;
      }
    }
     while (inductionVariable_1 <= 255);
  var ink = new Int8Array(size);
  var totalInk = 0;
  var inductionVariable_2 = 0;
  if (inductionVariable_2 < size)
    do {
      var pos = inductionVariable_2;
      inductionVariable_2 = inductionVariable_2 + 1 | 0;
      if (abs_0(thumbnail[pos] - background | 0) > 40) {
        ink[pos] = 1;
        totalInk = totalInk + 1 | 0;
      }
    }
     while (inductionVariable_2 < size);
  if (totalInk < (imul_0(size, 18) / 100 | 0) || totalInk > (imul_0(size, 82) / 100 | 0))
    return null;
  // Inline function 'kotlin.collections.mutableListOf' call
  var candidates = ArrayList_init_$Create$();
  var seen = new Int8Array(size);
  var queue = new Int32Array(size);
  var inductionVariable_3 = 0;
  var last = ink.length - 1 | 0;
  if (inductionVariable_3 <= last)
    $l$loop_3: do {
      var seed = inductionVariable_3;
      inductionVariable_3 = inductionVariable_3 + 1 | 0;
      if (ink[seed] === 0 || !(seen[seed] === 0))
        continue $l$loop_3;
      var head = 0;
      var tail = 1;
      queue[0] = seed;
      seen[seed] = 1;
      var minX = seed % w | 0;
      var maxX = minX;
      var minY = seed / w | 0;
      var maxY = minY;
      while (head < tail) {
        var _unary__edvuaz = head;
        head = _unary__edvuaz + 1 | 0;
        var pixel = queue[_unary__edvuaz];
        var x_0 = pixel % w | 0;
        var y_0 = pixel / w | 0;
        // Inline function 'kotlin.comparisons.minOf' call
        var a = minX;
        minX = Math.min(a, x_0);
        // Inline function 'kotlin.comparisons.maxOf' call
        var a_0 = maxX;
        maxX = Math.max(a_0, x_0);
        // Inline function 'kotlin.comparisons.minOf' call
        var a_1 = minY;
        minY = Math.min(a_1, y_0);
        // Inline function 'kotlin.comparisons.maxOf' call
        var a_2 = maxY;
        maxY = Math.max(a_2, y_0);
        var inductionVariable_4 = -1;
        if (inductionVariable_4 <= 1)
          $l$loop_1: do {
            var dy = inductionVariable_4;
            inductionVariable_4 = inductionVariable_4 + 1 | 0;
            var ny = y_0 + dy | 0;
            if (ny < 0 || ny >= h)
              continue $l$loop_1;
            var inductionVariable_5 = -1;
            if (inductionVariable_5 <= 1)
              $l$loop_2: do {
                var dx = inductionVariable_5;
                inductionVariable_5 = inductionVariable_5 + 1 | 0;
                var nx = x_0 + dx | 0;
                if (nx < 0 || nx >= w || (dx === 0 && dy === 0))
                  continue $l$loop_2;
                var neighbour = imul_0(ny, w) + nx | 0;
                if (!(ink[neighbour] === 0) && seen[neighbour] === 0) {
                  seen[neighbour] = 1;
                  var _unary__edvuaz_0 = tail;
                  tail = _unary__edvuaz_0 + 1 | 0;
                  queue[_unary__edvuaz_0] = neighbour;
                }
              }
               while (inductionVariable_5 <= 1);
          }
           while (inductionVariable_4 <= 1);
      }
      var bw = (maxX - minX | 0) + 1 | 0;
      var bh = (maxY - minY | 0) + 1 | 0;
      var boxArea = imul_0(bw, bh);
      if (imul_0(bw, 100) < imul_0(w, 24) || imul_0(bh, 100) < imul_0(h, 16) || imul_0(boxArea, 1000) < imul_0(size, 55) || imul_0(tail, 1000) < imul_0(size, 12) || imul_0(tail, 100) < imul_0(boxArea, 10) || imul_0(tail, 100) > imul_0(boxArea, 92))
        continue $l$loop_3;
      var tmp_1 = 0;
      var tmp_2 = new Int32Array(bh);
      while (tmp_1 < bh) {
        tmp_2[tmp_1] = bw;
        tmp_1 = tmp_1 + 1 | 0;
      }
      var rowLeft = tmp_2;
      var tmp_3 = 0;
      var tmp_4 = new Int32Array(bh);
      while (tmp_3 < bh) {
        tmp_4[tmp_3] = -1;
        tmp_3 = tmp_3 + 1 | 0;
      }
      var rowRight = tmp_4;
      var tmp_5 = 0;
      var tmp_6 = new Int32Array(bw);
      while (tmp_5 < bw) {
        tmp_6[tmp_5] = bh;
        tmp_5 = tmp_5 + 1 | 0;
      }
      var colTop = tmp_6;
      var tmp_7 = 0;
      var tmp_8 = new Int32Array(bw);
      while (tmp_7 < bw) {
        tmp_8[tmp_7] = -1;
        tmp_7 = tmp_7 + 1 | 0;
      }
      var colBottom = tmp_8;
      var inductionVariable_6 = 0;
      var last_0 = tail;
      if (inductionVariable_6 < last_0)
        do {
          var i = inductionVariable_6;
          inductionVariable_6 = inductionVariable_6 + 1 | 0;
          var pixel_0 = queue[i];
          var rx = (pixel_0 % w | 0) - minX | 0;
          var ry = (pixel_0 / w | 0) - minY | 0;
          // Inline function 'kotlin.comparisons.minOf' call
          var a_3 = rowLeft[ry];
          rowLeft[ry] = Math.min(a_3, rx);
          // Inline function 'kotlin.comparisons.maxOf' call
          var a_4 = rowRight[ry];
          rowRight[ry] = Math.max(a_4, rx);
          // Inline function 'kotlin.comparisons.minOf' call
          var a_5 = colTop[rx];
          colTop[rx] = Math.min(a_5, ry);
          // Inline function 'kotlin.comparisons.maxOf' call
          var a_6 = colBottom[rx];
          colBottom[rx] = Math.max(a_6, ry);
        }
         while (inductionVariable_6 < last_0);
      var tmp0 = listOf_0([recoverFrameEvidenceViews$straightSupport(rowLeft, bw), recoverFrameEvidenceViews$straightSupport(rowRight, bw), recoverFrameEvidenceViews$straightSupport(colTop, bh), recoverFrameEvidenceViews$straightSupport(colBottom, bh)]);
      var tmp$ret$14;
      $l$block: {
        // Inline function 'kotlin.collections.count' call
        var tmp_9;
        if (isInterface(tmp0, Collection)) {
          tmp_9 = tmp0.isEmpty_y1axqb_k$();
        } else {
          tmp_9 = false;
        }
        if (tmp_9) {
          tmp$ret$14 = 0;
          break $l$block;
        }
        var count = 0;
        var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
        while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
          var element = _iterator__ex2g4s.next_20eer_k$();
          if (element >= 74) {
            count = count + 1 | 0;
            checkCountOverflow(count);
          }
        }
        tmp$ret$14 = count;
      }
      var sides = tmp$ret$14;
      if (sides >= 2) {
        candidates.add_utx5q5_k$(new PanelDetectionCore$recoverFrameEvidenceViews$FrameCandidate(new PageRegion(coerceAtLeast(imul_0(minX, 2) - 1 | 0, 0), coerceAtLeast(imul_0(minY, 2) - 1 | 0, 0), coerceAtMost_0(imul_0(maxX + 1 | 0, 2) + 1 | 0, width), coerceAtMost_0(imul_0(maxY + 1 | 0, 2) + 1 | 0, height)), sides));
      }
      if (candidates.get_size_woubt6_k$() > 9)
        return null;
    }
     while (inductionVariable_3 <= last);
  var tmp_10;
  var tmp_11;
  if (candidates.get_size_woubt6_k$() < 3) {
    tmp_11 = true;
  } else {
    var tmp$ret$16;
    $l$block_0: {
      // Inline function 'kotlin.collections.count' call
      var tmp_12;
      if (isInterface(candidates, Collection)) {
        tmp_12 = candidates.isEmpty_y1axqb_k$();
      } else {
        tmp_12 = false;
      }
      if (tmp_12) {
        tmp$ret$16 = 0;
        break $l$block_0;
      }
      var count_0 = 0;
      var _iterator__ex2g4s_0 = candidates.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
        if (element_0.sides_1 >= 3) {
          count_0 = count_0 + 1 | 0;
          checkCountOverflow(count_0);
        }
      }
      tmp$ret$16 = count_0;
    }
    tmp_11 = imul_0(tmp$ret$16, 100) < imul_0(candidates.get_size_woubt6_k$(), 60);
  }
  if (tmp_11) {
    tmp_10 = true;
  } else {
    // Inline function 'kotlin.collections.sumOf' call
    var sum = 0;
    var _iterator__ex2g4s_1 = candidates.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
      var element_1 = _iterator__ex2g4s_1.next_20eer_k$();
      var tmp_13 = sum;
      sum = tmp_13 + element_1.sides_1 | 0;
    }
    var tmp$ret$19 = sum;
    tmp_10 = imul_0(tmp$ret$19, 2) < imul_0(candidates.get_size_woubt6_k$(), 5);
  }
  if (tmp_10)
    return null;
  var inductionVariable_7 = 0;
  var last_1 = candidates.get_size_woubt6_k$() - 1 | 0;
  if (inductionVariable_7 <= last_1)
    do {
      var i_0 = inductionVariable_7;
      inductionVariable_7 = inductionVariable_7 + 1 | 0;
      var inductionVariable_8 = i_0 + 1 | 0;
      var last_2 = candidates.get_size_woubt6_k$();
      if (inductionVariable_8 < last_2)
        do {
          var j = inductionVariable_8;
          inductionVariable_8 = inductionVariable_8 + 1 | 0;
          var a_7 = candidates.get_c1px32_k$(i_0).box_1;
          var b = candidates.get_c1px32_k$(j).box_1;
          var tmp0_0 = fromInt(a_7.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other = a_7.get_height_e7t92o_k$();
          var aArea = multiply(tmp0_0, fromInt(other));
          var tmp0_1 = fromInt(b.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other_0 = b.get_height_e7t92o_k$();
          var bArea = multiply(tmp0_1, fromInt(other_0));
          // Inline function 'kotlin.Long.times' call
          var this_1 = recoverFrameEvidenceViews$intersectArea(a_7, b);
          var tmp_14 = multiply(this_1, fromInt(100));
          // Inline function 'kotlin.comparisons.minOf' call
          // Inline function 'kotlin.Long.times' call
          var this_2 = compare(aArea, bArea) <= 0 ? aArea : bArea;
          var tmp$ret$24 = multiply(this_2, fromInt(28));
          if (compare(tmp_14, tmp$ret$24) > 0)
            return null;
        }
         while (inductionVariable_8 < last_2);
    }
     while (inductionVariable_7 <= last_1);
  var covered = new Int8Array(size);
  var _iterator__ex2g4s_2 = candidates.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
    var candidate = _iterator__ex2g4s_2.next_20eer_k$();
    var box = candidate.box_1;
    var inductionVariable_9 = box.top_1 / 2 | 0;
    var last_3 = coerceAtMost_0((box.bottom_1 + 1 | 0) / 2 | 0, h);
    if (inductionVariable_9 < last_3)
      do {
        var y_1 = inductionVariable_9;
        inductionVariable_9 = inductionVariable_9 + 1 | 0;
        var inductionVariable_10 = box.left_1 / 2 | 0;
        var last_4 = coerceAtMost_0((box.right_1 + 1 | 0) / 2 | 0, w);
        if (inductionVariable_10 < last_4)
          do {
            var x_1 = inductionVariable_10;
            inductionVariable_10 = inductionVariable_10 + 1 | 0;
            covered[imul_0(y_1, w) + x_1 | 0] = 1;
          }
           while (inductionVariable_10 < last_4);
      }
       while (inductionVariable_9 < last_3);
  }
  var coveredArea = 0;
  var coveredInk = 0;
  var inductionVariable_11 = 0;
  if (inductionVariable_11 < size)
    $l$loop_4: do {
      var pos_0 = inductionVariable_11;
      inductionVariable_11 = inductionVariable_11 + 1 | 0;
      if (covered[pos_0] === 0)
        continue $l$loop_4;
      coveredArea = coveredArea + 1 | 0;
      if (!(ink[pos_0] === 0)) {
        coveredInk = coveredInk + 1 | 0;
      }
    }
     while (inductionVariable_11 < size);
  if (imul_0(coveredArea, 100) < imul_0(size, 45) || imul_0(coveredInk, 100) < imul_0(totalInk, 90))
    return null;
  var paperSeen = new Int8Array(size);
  var inductionVariable_12 = 0;
  var last_5 = ink.length - 1 | 0;
  if (inductionVariable_12 <= last_5)
    $l$loop_8: do {
      var seed_0 = inductionVariable_12;
      inductionVariable_12 = inductionVariable_12 + 1 | 0;
      if (!(ink[seed_0] === 0) || !(paperSeen[seed_0] === 0))
        continue $l$loop_8;
      var head_0 = 0;
      var tail_0 = 1;
      queue[0] = seed_0;
      paperSeen[seed_0] = 1;
      var borderTouch = false;
      while (head_0 < tail_0) {
        var _unary__edvuaz_1 = head_0;
        head_0 = _unary__edvuaz_1 + 1 | 0;
        var pixel_1 = queue[_unary__edvuaz_1];
        var x_2 = pixel_1 % w | 0;
        var y_2 = pixel_1 / w | 0;
        if (x_2 === 0 || y_2 === 0 || x_2 === (w - 1 | 0) || y_2 === (h - 1 | 0))
          borderTouch = true;
        var inductionVariable_13 = -1;
        if (inductionVariable_13 <= 1)
          $l$loop_6: do {
            var dy_0 = inductionVariable_13;
            inductionVariable_13 = inductionVariable_13 + 1 | 0;
            var ny_0 = y_2 + dy_0 | 0;
            if (ny_0 < 0 || ny_0 >= h)
              continue $l$loop_6;
            var inductionVariable_14 = -1;
            if (inductionVariable_14 <= 1)
              $l$loop_7: do {
                var dx_0 = inductionVariable_14;
                inductionVariable_14 = inductionVariable_14 + 1 | 0;
                var nx_0 = x_2 + dx_0 | 0;
                if (nx_0 < 0 || nx_0 >= w || (dx_0 === 0 && dy_0 === 0))
                  continue $l$loop_7;
                var neighbour_0 = imul_0(ny_0, w) + nx_0 | 0;
                if (ink[neighbour_0] === 0 && paperSeen[neighbour_0] === 0) {
                  paperSeen[neighbour_0] = 1;
                  var _unary__edvuaz_2 = tail_0;
                  tail_0 = _unary__edvuaz_2 + 1 | 0;
                  queue[_unary__edvuaz_2] = neighbour_0;
                }
              }
               while (inductionVariable_14 <= 1);
          }
           while (inductionVariable_13 <= 1);
      }
      if (borderTouch || imul_0(tail_0, 1000) < imul_0(size, 2) || imul_0(tail_0, 100) > imul_0(size, 12))
        continue $l$loop_8;
      var owners = new Int32Array(candidates.get_size_woubt6_k$());
      var inductionVariable_15 = 0;
      var last_6 = tail_0;
      if (inductionVariable_15 < last_6)
        do {
          var i_1 = inductionVariable_15;
          inductionVariable_15 = inductionVariable_15 + 1 | 0;
          var pixel_2 = queue[i_1];
          var x_3 = imul_0(pixel_2 % w | 0, 2);
          var y_3 = imul_0(pixel_2 / w | 0, 2);
          var owner = -1;
          var inductionVariable_16 = 0;
          var last_7 = candidates.get_size_woubt6_k$() - 1 | 0;
          if (inductionVariable_16 <= last_7)
            $l$loop_9: do {
              var index = inductionVariable_16;
              inductionVariable_16 = inductionVariable_16 + 1 | 0;
              var box_0 = candidates.get_c1px32_k$(index).box_1;
              var tmp_15;
              var containsLower = box_0.left_1;
              if (x_3 < box_0.right_1 ? containsLower <= x_3 : false) {
                var containsLower_0 = box_0.top_1;
                tmp_15 = y_3 < box_0.bottom_1 ? containsLower_0 <= y_3 : false;
              } else {
                tmp_15 = false;
              }
              if (tmp_15) {
                if (owner >= 0) {
                  owner = -2;
                  break $l$loop_9;
                }
                owner = index;
              }
            }
             while (inductionVariable_16 <= last_7);
          if (owner >= 0) {
            var _index_0__fvwizt = owner;
            owners[_index_0__fvwizt] = owners[_index_0__fvwizt] + 1 | 0;
          }
        }
         while (inductionVariable_15 < last_6);
      // Inline function 'kotlin.collections.count' call
      var count_1 = 0;
      var inductionVariable_17 = 0;
      var last_8 = owners.length;
      while (inductionVariable_17 < last_8) {
        var element_2 = owners[inductionVariable_17];
        inductionVariable_17 = inductionVariable_17 + 1 | 0;
        if (imul_0(element_2, 100) >= imul_0(tail_0, 8)) {
          count_1 = count_1 + 1 | 0;
        }
      }
      if (count_1 >= 2) {
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('frame-confidence', new PageRegion(0, 0, width, height), 'reject', 'enclosed speech/background region crosses candidate panel frames'));
        return null;
      }
    }
     while (inductionVariable_12 <= last_5);
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(candidates, 10));
  var _iterator__ex2g4s_3 = candidates.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s_3.next_20eer_k$();
    var tmp$ret$27 = item.box_1;
    destination.add_utx5q5_k$(tmp$ret$27);
  }
  var tmp_16 = destination;
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_17 = PanelDetectionCore$recoverFrameEvidenceViews$lambda;
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_3 = new sam$kotlin_Comparator$0_7(tmp_17);
  var tmp_18 = PanelDetectionCore$recoverFrameEvidenceViews$lambda_0(this_3);
  var tmp$ret$31 = new sam$kotlin_Comparator$0_7(tmp_18);
  var sorted = sortedWith(tmp_16, tmp$ret$31);
  // Inline function 'kotlin.collections.mutableListOf' call
  var ordered = ArrayList_init_$Create$();
  var remaining = toMutableList(sorted);
  $l$loop_10: while (true) {
    // Inline function 'kotlin.collections.isNotEmpty' call
    if (!!remaining.isEmpty_y1axqb_k$()) {
      break $l$loop_10;
    }
    var leader = first(remaining);
    // Inline function 'kotlin.collections.filter' call
    // Inline function 'kotlin.collections.filterTo' call
    var destination_0 = ArrayList_init_$Create$();
    var _iterator__ex2g4s_4 = remaining.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
      var element_3 = _iterator__ex2g4s_4.next_20eer_k$();
      var tmp_19 = abs_0(element_3.top_1 - leader.top_1 | 0);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_0 = height / 12 | 0;
      if (tmp_19 <= Math.max(14, b_0)) {
        destination_0.add_utx5q5_k$(element_3);
      }
    }
    var sameRow = destination_0;
    var tmp_20;
    if (rightToLeft) {
      // Inline function 'kotlin.collections.sortedByDescending' call
      // Inline function 'kotlin.comparisons.compareByDescending' call
      var tmp_21 = PanelDetectionCore$recoverFrameEvidenceViews$lambda_1;
      var tmp$ret$38 = new sam$kotlin_Comparator$0_7(tmp_21);
      tmp_20 = sortedWith(sameRow, tmp$ret$38);
    } else {
      // Inline function 'kotlin.collections.sortedBy' call
      // Inline function 'kotlin.comparisons.compareBy' call
      var tmp_22 = PanelDetectionCore$recoverFrameEvidenceViews$lambda_2;
      var tmp$ret$40 = new sam$kotlin_Comparator$0_7(tmp_22);
      tmp_20 = sortedWith(sameRow, tmp$ret$40);
    }
    ordered.addAll_h3ej1q_k$(tmp_20);
    remaining.removeAll_1fano1_k$(sameRow);
  }
  if (trace == null)
    null;
  else
    trace(new PanelDebugEvent('frame-confidence', new PageRegion(0, 0, width, height), 'accept', 'background-relative components with validated frame sides, coverage and balloon veto'));
  return ordered;
};
protoOf(PanelDetectionCore).isIllustratedPromotionalBanner_maeay8_k$ = function (width, height, grayscale) {
  if (width < 320 || height < 250 || compare(multiply(fromInt(width), new Long(100, 0)), multiply(fromInt(height), new Long(116, 0))) < 0 || !(grayscale.length === imul_0(width, height)))
    return false;
  if (isIllustratedPromotionalBanner$blackFraction(height, width, grayscale, 12, 70) < 0.2 || isIllustratedPromotionalBanner$blackFraction(height, width, grayscale, 81, 94) < 0.29)
    return false;
  var longestPaleRun = 0;
  var paleRun = 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = width / 300 | 0;
  var stride = Math.max(1, b);
  var inductionVariable = imul_0(height, 69) / 100 | 0;
  var last = imul_0(height, 84) / 100 | 0;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var dark = 0;
      var samples = 0;
      var progression = step(until(0, width), stride);
      var inductionVariable_0 = progression.first_1;
      var last_0 = progression.last_1;
      var step_0 = progression.step_1;
      if (step_0 > 0 && inductionVariable_0 <= last_0 || (step_0 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_0 | 0;
          samples = samples + 1 | 0;
          if (isIllustratedPromotionalBanner$black(grayscale, width, x, y)) {
            dark = dark + 1 | 0;
          }
        }
         while (!(x === last_0));
      paleRun = samples > 0 && dark / samples < 0.018 ? paleRun + 1 | 0 : 0;
      var tmp0 = longestPaleRun;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_0 = paleRun;
      longestPaleRun = Math.max(tmp0, b_0);
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(longestPaleRun);
  var tmp = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(height);
  var tmp$ret$3 = multiply(this_1, fromInt(2));
  if (compare(tmp, tmp$ret$3) < 0)
    return false;
  var y0 = imul_0(height, 12) / 100 | 0;
  var y1 = imul_0(height, 70) / 100 | 0;
  var lastQualifiedX = -width | 0;
  var rails = 0;
  var inductionVariable_1 = imul_0(width, 5) / 100 | 0;
  var last_1 = imul_0(width, 95) / 100 | 0;
  if (inductionVariable_1 < last_1)
    do {
      var x_0 = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      var dark_0 = 0;
      var samples_0 = 0;
      var progression_0 = step(until(y0, y1), 3);
      var inductionVariable_2 = progression_0.first_1;
      var last_2 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_2 <= last_2 || (step_1 < 0 && last_2 <= inductionVariable_2))
        do {
          var y_0 = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + step_1 | 0;
          samples_0 = samples_0 + 1 | 0;
          if (isIllustratedPromotionalBanner$black(grayscale, width, x_0, y_0)) {
            dark_0 = dark_0 + 1 | 0;
          }
        }
         while (!(y_0 === last_2));
      if (samples_0 > 0 && imul_0(dark_0, 100) >= imul_0(samples_0, 70)) {
        var tmp_0 = x_0 - lastQualifiedX | 0;
        // Inline function 'kotlin.comparisons.maxOf' call
        var b_1 = width / 100 | 0;
        if (tmp_0 > Math.max(3, b_1)) {
          rails = rails + 1 | 0;
        }
        lastQualifiedX = x_0;
        if (rails >= 3)
          return true;
      }
    }
     while (inductionVariable_1 < last_1);
  return false;
};
protoOf(PanelDetectionCore).detect_it2ey2_k$ = function (width, height, grayscale, rightToLeft, allowOverlapRescue, trace) {
  var tmp;
  if (width > 0 && height > 0) {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(height));
    tmp = compare(tmp$ret$0, new Long(1048576, 0)) <= 0;
  } else {
    tmp = false;
  }
  // Inline function 'kotlin.require' call
  if (!tmp) {
    var message = 'Panel detection needs a bounded, nonempty thumbnail';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(width, height))) {
    var message_0 = 'Grayscale thumbnail dimensions do not match';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  var whole = new PageRegion(0, 0, width, height);
  if (compare(fromInt(height), multiply(fromInt(width), new Long(3, 0))) > 0)
    return detect$fallback(trace, whole, 'long strip: preserve existing webtoon slicing');
  if (looksLikeTextDominantPage(this, width, height, grayscale)) {
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'keep', 'repeated text-like horizontal bands; do not fragment prose into comic panels'));
    return new PanelPlan(listOf(whole), false, 'text-dominant source kept intact', true);
  }
  if (this.isIllustratedPromotionalBanner_maeay8_k$(width, height, grayscale)) {
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'keep', 'framed illustrated montage with an oversized lower title banner'));
    return new PanelPlan(listOf(whole), false, 'promotional montage and graphic headline kept together', true);
  }
  var detector = new Detector(width, height, grayscale, trace);
  var rows = detector.partitionRows_fd5xew_k$(whole, true, true);
  if (PairedStructure_instance.artwork_7flt11_k$(width, height, grayscale, rows)) {
    var why = 'single enclosed illustrated activity sheet; preserve composition';
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'keep', why));
    return new PanelPlan(listOf(whole), false, why, true);
  }
  var tmp3_safe_receiver = PairedStructure_instance.recover_h8vg9n_k$(width, height, grayscale, rows, rightToLeft, true);
  if (tmp3_safe_receiver == null)
    null;
  else {
    // Inline function 'kotlin.let' call
    var why_0 = 'paired slanted tier borders and verified internal panel rails';
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'accept', why_0));
    return new PanelPlan(tmp3_safe_receiver, false, why_0);
  }
  // Inline function 'kotlin.collections.mutableListOf' call
  var output = ArrayList_init_$Create$();
  var recoveredRows = 0;
  var absorbedShortFooter = false;
  var iterator = rows.iterator_jk1svi_k$();
  var index = 0;
  $l$loop_2: while (iterator.hasNext_bitz1p_k$()) {
    var index_0 = index;
    index = index + 1 | 0;
    var row = iterator.next_20eer_k$();
    var available = (32 - output.get_size_woubt6_k$() | 0) - ((rows.get_size_woubt6_k$() - index_0 | 0) - 1 | 0) | 0;
    if (available < 2) {
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', row, 'keep', 'panel limit'));
      output.add_utx5q5_k$(row);
      continue $l$loop_2;
    }
    var rowDetector = new Detector(width, height, grayscale, trace);
    if (index_0 === get_lastIndex_2(rows) && index_0 > 0 && row.bottom_1 === height && rowDetector.isShallowUnframedTier_ee705t_k$(row) && rowDetector.isLowInkFooter_8lar0s_k$(row)) {
      var previousRow = rows.get_c1px32_k$(index_0 - 1 | 0);
      // Inline function 'kotlin.collections.filter' call
      var tmp0 = get_indices(output);
      // Inline function 'kotlin.collections.filterTo' call
      var destination = ArrayList_init_$Create$();
      var inductionVariable = tmp0.first_1;
      var last_0 = tmp0.last_1;
      if (inductionVariable <= last_0)
        do {
          var element = inductionVariable;
          inductionVariable = inductionVariable + 1 | 0;
          var ix = element;
          var r = output.get_c1px32_k$(ix);
          if (r.top_1 === previousRow.top_1 && r.bottom_1 === row.top_1) {
            destination.add_utx5q5_k$(element);
          }
        }
         while (!(element === last_0));
      // Inline function 'kotlin.collections.sortedBy' call
      // Inline function 'kotlin.comparisons.compareBy' call
      var tmp_0 = PanelDetectionCore$detect$lambda(output);
      var tmp$ret$10 = new sam$kotlin_Comparator$0_8(tmp_0);
      var adjacent = sortedWith(destination, tmp$ret$10);
      var tmp_1;
      var tmp_2;
      var tmp_3;
      var containsArg = adjacent.get_size_woubt6_k$();
      if (1 <= containsArg ? containsArg <= 3 : false) {
        tmp_3 = output.get_c1px32_k$(first(adjacent)).left_1 === 0;
      } else {
        tmp_3 = false;
      }
      if (tmp_3) {
        tmp_2 = output.get_c1px32_k$(last(adjacent)).right_1 === width;
      } else {
        tmp_2 = false;
      }
      if (tmp_2) {
        var tmp0_0 = zipWithNext(adjacent);
        var tmp$ret$12;
        $l$block_0: {
          // Inline function 'kotlin.collections.all' call
          var tmp_4;
          if (isInterface(tmp0_0, Collection)) {
            tmp_4 = tmp0_0.isEmpty_y1axqb_k$();
          } else {
            tmp_4 = false;
          }
          if (tmp_4) {
            tmp$ret$12 = true;
            break $l$block_0;
          }
          var _iterator__ex2g4s = tmp0_0.iterator_jk1svi_k$();
          while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
            var element_0 = _iterator__ex2g4s.next_20eer_k$();
            var a = element_0.component1_7eebsc_k$();
            var b = element_0.component2_7eebsb_k$();
            if (!(output.get_c1px32_k$(a).right_1 === output.get_c1px32_k$(b).left_1)) {
              tmp$ret$12 = false;
              break $l$block_0;
            }
          }
          tmp$ret$12 = true;
        }
        tmp_1 = tmp$ret$12;
      } else {
        tmp_1 = false;
      }
      var joinsSafely = tmp_1;
      if (joinsSafely) {
        var _iterator__ex2g4s_0 = adjacent.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
          var ix_0 = _iterator__ex2g4s_0.next_20eer_k$();
          output.set_82063s_k$(ix_0, output.get_c1px32_k$(ix_0).copy$default_3bk1ze_k$(VOID, VOID, VOID, row.bottom_1));
        }
        absorbedShortFooter = true;
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('tier', row, 'absorb', 'terminal ruled footer retained inside preceding illustrated tier'));
      } else {
        output.add_utx5q5_k$(row);
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('tier', row, 'keep', 'terminal ruled footer has no safe adjacent full-width partition'));
      }
      continue $l$loop_2;
    }
    if (rowDetector.isSparseRow_wmoo6z_k$(row)) {
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', row, 'keep', 'sparse thumbnail tier'));
      output.add_utx5q5_k$(row);
      continue $l$loop_2;
    }
    var node = rowDetector.partition_9ipvmf_k$(row, 0);
    var tmp_5;
    if (node == null) {
      tmp_5 = null;
    } else {
      // Inline function 'kotlin.let' call
      tmp_5 = PanelReadingOrder_instance.flatten_tk1v8l_k$(node, rightToLeft);
    }
    var candidates = tmp_5;
    var tmp_6;
    var tmp_7;
    var tmp_8;
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(row.bottom_1);
    var tmp$ret$16 = multiply(this_1, fromInt(4));
    if (compare(tmp$ret$16, fromInt(height)) <= 0) {
      tmp_8 = rowDetector.isShallowUnframedTier_ee705t_k$(row);
    } else {
      tmp_8 = false;
    }
    if (tmp_8) {
      tmp_7 = !(candidates == null);
    } else {
      tmp_7 = false;
    }
    if (tmp_7) {
      tmp_6 = candidates.get_size_woubt6_k$() >= 3;
    } else {
      tmp_6 = false;
    }
    if (tmp_6) {
      output.add_utx5q5_k$(row);
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', row, 'keep', 'shallow unframed headline candidate fragments'));
      continue $l$loop_2;
    }
    var tmp_9;
    var tmp_10;
    var tmp_11;
    var tmp_12;
    var tmp_13;
    var tmp_14;
    if (!(candidates == null)) {
      var containsArg_0 = candidates.get_size_woubt6_k$();
      tmp_14 = 2 <= containsArg_0 ? containsArg_0 <= available : false;
    } else {
      tmp_14 = false;
    }
    if (tmp_14) {
      var tmp$ret$17;
      $l$block_2: {
        // Inline function 'kotlin.collections.all' call
        var tmp_15;
        if (isInterface(candidates, Collection)) {
          tmp_15 = candidates.isEmpty_y1axqb_k$();
        } else {
          tmp_15 = false;
        }
        if (tmp_15) {
          tmp$ret$17 = true;
          break $l$block_2;
        }
        var _iterator__ex2g4s_1 = candidates.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
          var element_1 = _iterator__ex2g4s_1.next_20eer_k$();
          if (!(element_1.get_width_j0q4yl_k$() > 0 && element_1.get_height_e7t92o_k$() > 0 && rowDetector.hasContent_373tjo_k$(element_1) && !rowDetector.isLikelyBorderFragment_dasckf_k$(element_1))) {
            tmp$ret$17 = false;
            break $l$block_2;
          }
        }
        tmp$ret$17 = true;
      }
      tmp_13 = tmp$ret$17;
    } else {
      tmp_13 = false;
    }
    if (tmp_13) {
      var tmp$ret$19;
      $l$block_4: {
        // Inline function 'kotlin.collections.none' call
        var tmp_16;
        if (isInterface(candidates, Collection)) {
          tmp_16 = candidates.isEmpty_y1axqb_k$();
        } else {
          tmp_16 = false;
        }
        if (tmp_16) {
          tmp$ret$19 = true;
          break $l$block_4;
        }
        var _iterator__ex2g4s_2 = candidates.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
          var element_2 = _iterator__ex2g4s_2.next_20eer_k$();
          var tmp0_1 = fromInt(element_2.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other = element_2.get_height_e7t92o_k$();
          // Inline function 'kotlin.Long.times' call
          var this_2 = multiply(tmp0_1, fromInt(other));
          var tmp_17 = multiply(this_2, fromInt(100));
          var tmp0_2 = fromInt(row.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other_0 = row.get_height_e7t92o_k$();
          // Inline function 'kotlin.Long.times' call
          var this_3 = multiply(tmp0_2, fromInt(other_0));
          var tmp$ret$23 = multiply(this_3, fromInt(2));
          if (compare(tmp_17, tmp$ret$23) < 0) {
            tmp$ret$19 = false;
            break $l$block_4;
          }
        }
        tmp$ret$19 = true;
      }
      tmp_12 = tmp$ret$19;
    } else {
      tmp_12 = false;
    }
    if (tmp_12) {
      var tmp$ret$25;
      $l$block_6: {
        // Inline function 'kotlin.collections.none' call
        var tmp_18;
        if (isInterface(candidates, Collection)) {
          tmp_18 = candidates.isEmpty_y1axqb_k$();
        } else {
          tmp_18 = false;
        }
        if (tmp_18) {
          tmp$ret$25 = true;
          break $l$block_6;
        }
        var _iterator__ex2g4s_3 = candidates.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
          var element_3 = _iterator__ex2g4s_3.next_20eer_k$();
          var tmp_19;
          // Inline function 'kotlin.Long.times' call
          var this_4 = fromInt(element_3.get_width_j0q4yl_k$());
          var tmp_20 = multiply(this_4, fromInt(100));
          // Inline function 'kotlin.Long.times' call
          var this_5 = fromInt(row.get_width_j0q4yl_k$());
          var tmp$ret$27 = multiply(this_5, fromInt(8));
          if (compare(tmp_20, tmp$ret$27) < 0) {
            tmp_19 = true;
          } else {
            // Inline function 'kotlin.Long.times' call
            var this_6 = fromInt(element_3.get_height_e7t92o_k$());
            var tmp_21 = multiply(this_6, fromInt(100));
            // Inline function 'kotlin.Long.times' call
            var this_7 = fromInt(row.get_height_e7t92o_k$());
            var tmp$ret$29 = multiply(this_7, fromInt(8));
            tmp_19 = compare(tmp_21, tmp$ret$29) < 0;
          }
          if (tmp_19) {
            tmp$ret$25 = false;
            break $l$block_6;
          }
        }
        tmp$ret$25 = true;
      }
      tmp_11 = tmp$ret$25;
    } else {
      tmp_11 = false;
    }
    if (tmp_11) {
      var tmp_22;
      if (candidates.get_size_woubt6_k$() > 12) {
        var tmp$ret$31;
        $l$block_7: {
          // Inline function 'kotlin.collections.count' call
          var tmp_23;
          if (isInterface(candidates, Collection)) {
            tmp_23 = candidates.isEmpty_y1axqb_k$();
          } else {
            tmp_23 = false;
          }
          if (tmp_23) {
            tmp$ret$31 = 0;
            break $l$block_7;
          }
          var count = 0;
          var _iterator__ex2g4s_4 = candidates.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
            var element_4 = _iterator__ex2g4s_4.next_20eer_k$();
            var tmp0_3 = fromInt(element_4.get_width_j0q4yl_k$());
            // Inline function 'kotlin.Long.times' call
            var other_1 = element_4.get_height_e7t92o_k$();
            // Inline function 'kotlin.Long.times' call
            var this_8 = multiply(tmp0_3, fromInt(other_1));
            var tmp_24 = multiply(this_8, fromInt(100));
            var tmp0_4 = fromInt(row.get_width_j0q4yl_k$());
            // Inline function 'kotlin.Long.times' call
            var other_2 = row.get_height_e7t92o_k$();
            // Inline function 'kotlin.Long.times' call
            var this_9 = multiply(tmp0_4, fromInt(other_2));
            var tmp$ret$35 = multiply(this_9, fromInt(5));
            if (compare(tmp_24, tmp$ret$35) < 0) {
              count = count + 1 | 0;
              checkCountOverflow(count);
            }
          }
          tmp$ret$31 = count;
        }
        tmp_22 = tmp$ret$31 >= 4;
      } else {
        tmp_22 = false;
      }
      tmp_10 = !tmp_22;
    } else {
      tmp_10 = false;
    }
    if (tmp_10) {
      tmp_9 = coversRegion(this, candidates, row);
    } else {
      tmp_9 = false;
    }
    var valid = tmp_9;
    if (valid) {
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', row, 'accept', 'validated ' + ensureNotNull(candidates).get_size_woubt6_k$() + ' panel candidates'));
      output.addAll_h3ej1q_k$(ensureNotNull(candidates));
    } else {
      if (!(trace == null)) {
        var tmp_25;
        if (candidates == null) {
          tmp_25 = 'recursive partition unavailable';
        } else {
          var containsArg_1 = candidates.get_size_woubt6_k$();
          if (!(2 <= containsArg_1 ? containsArg_1 <= available : false)) {
            tmp_25 = 'candidate count outside permitted range';
          } else {
            var tmp$ret$37;
            $l$block_9: {
              // Inline function 'kotlin.collections.any' call
              var tmp_26;
              if (isInterface(candidates, Collection)) {
                tmp_26 = candidates.isEmpty_y1axqb_k$();
              } else {
                tmp_26 = false;
              }
              if (tmp_26) {
                tmp$ret$37 = false;
                break $l$block_9;
              }
              var _iterator__ex2g4s_5 = candidates.iterator_jk1svi_k$();
              while (_iterator__ex2g4s_5.hasNext_bitz1p_k$()) {
                var element_5 = _iterator__ex2g4s_5.next_20eer_k$();
                if (!rowDetector.hasContent_373tjo_k$(element_5)) {
                  tmp$ret$37 = true;
                  break $l$block_9;
                }
              }
              tmp$ret$37 = false;
            }
            if (tmp$ret$37) {
              tmp_25 = 'candidate has insufficient ink';
            } else {
              var tmp$ret$39;
              $l$block_11: {
                // Inline function 'kotlin.collections.any' call
                var tmp_27;
                if (isInterface(candidates, Collection)) {
                  tmp_27 = candidates.isEmpty_y1axqb_k$();
                } else {
                  tmp_27 = false;
                }
                if (tmp_27) {
                  tmp$ret$39 = false;
                  break $l$block_11;
                }
                var _iterator__ex2g4s_6 = candidates.iterator_jk1svi_k$();
                while (_iterator__ex2g4s_6.hasNext_bitz1p_k$()) {
                  var element_6 = _iterator__ex2g4s_6.next_20eer_k$();
                  if (rowDetector.isLikelyBorderFragment_dasckf_k$(element_6)) {
                    tmp$ret$39 = true;
                    break $l$block_11;
                  }
                }
                tmp$ret$39 = false;
              }
              if (tmp$ret$39) {
                tmp_25 = 'candidate resembles border or text stroke';
              } else {
                var tmp$ret$41;
                $l$block_13: {
                  // Inline function 'kotlin.collections.any' call
                  var tmp_28;
                  if (isInterface(candidates, Collection)) {
                    tmp_28 = candidates.isEmpty_y1axqb_k$();
                  } else {
                    tmp_28 = false;
                  }
                  if (tmp_28) {
                    tmp$ret$41 = false;
                    break $l$block_13;
                  }
                  var _iterator__ex2g4s_7 = candidates.iterator_jk1svi_k$();
                  while (_iterator__ex2g4s_7.hasNext_bitz1p_k$()) {
                    var element_7 = _iterator__ex2g4s_7.next_20eer_k$();
                    var tmp0_5 = fromInt(element_7.get_width_j0q4yl_k$());
                    // Inline function 'kotlin.Long.times' call
                    var other_3 = element_7.get_height_e7t92o_k$();
                    // Inline function 'kotlin.Long.times' call
                    var this_10 = multiply(tmp0_5, fromInt(other_3));
                    var tmp_29 = multiply(this_10, fromInt(100));
                    var tmp0_6 = fromInt(row.get_width_j0q4yl_k$());
                    // Inline function 'kotlin.Long.times' call
                    var other_4 = row.get_height_e7t92o_k$();
                    // Inline function 'kotlin.Long.times' call
                    var this_11 = multiply(tmp0_6, fromInt(other_4));
                    var tmp$ret$45 = multiply(this_11, fromInt(2));
                    if (compare(tmp_29, tmp$ret$45) < 0) {
                      tmp$ret$41 = true;
                      break $l$block_13;
                    }
                  }
                  tmp$ret$41 = false;
                }
                if (tmp$ret$41) {
                  tmp_25 = 'candidate below minimum area';
                } else {
                  var tmp$ret$47;
                  $l$block_15: {
                    // Inline function 'kotlin.collections.any' call
                    var tmp_30;
                    if (isInterface(candidates, Collection)) {
                      tmp_30 = candidates.isEmpty_y1axqb_k$();
                    } else {
                      tmp_30 = false;
                    }
                    if (tmp_30) {
                      tmp$ret$47 = false;
                      break $l$block_15;
                    }
                    var _iterator__ex2g4s_8 = candidates.iterator_jk1svi_k$();
                    while (_iterator__ex2g4s_8.hasNext_bitz1p_k$()) {
                      var element_8 = _iterator__ex2g4s_8.next_20eer_k$();
                      var tmp_31;
                      // Inline function 'kotlin.Long.times' call
                      var this_12 = fromInt(element_8.get_width_j0q4yl_k$());
                      var tmp_32 = multiply(this_12, fromInt(100));
                      // Inline function 'kotlin.Long.times' call
                      var this_13 = fromInt(row.get_width_j0q4yl_k$());
                      var tmp$ret$49 = multiply(this_13, fromInt(8));
                      if (compare(tmp_32, tmp$ret$49) < 0) {
                        tmp_31 = true;
                      } else {
                        // Inline function 'kotlin.Long.times' call
                        var this_14 = fromInt(element_8.get_height_e7t92o_k$());
                        var tmp_33 = multiply(this_14, fromInt(100));
                        // Inline function 'kotlin.Long.times' call
                        var this_15 = fromInt(row.get_height_e7t92o_k$());
                        var tmp$ret$51 = multiply(this_15, fromInt(8));
                        tmp_31 = compare(tmp_33, tmp$ret$51) < 0;
                      }
                      if (tmp_31) {
                        tmp$ret$47 = true;
                        break $l$block_15;
                      }
                    }
                    tmp$ret$47 = false;
                  }
                  if (tmp$ret$47) {
                    tmp_25 = 'candidate too narrow or short';
                  } else {
                    if (candidates.get_size_woubt6_k$() > 12) {
                      tmp_25 = 'excessive small candidate fragments';
                    } else {
                      tmp_25 = 'candidate coverage invalid';
                    }
                  }
                }
              }
            }
          }
        }
        var rejected = tmp_25;
        trace(new PanelDebugEvent('tier', row, 'reject', rejected));
      }
      var recoveredColumns = rowDetector.retryRejectedRowColumns_cjkyfl_k$(row, available, rightToLeft);
      var tmp_34;
      if (recoveredColumns == null) {
        var tmp12_safe_receiver = rowDetector.recoverDarkGutter$default_5t34f1_k$(row, false);
        var tmp_35;
        if (tmp12_safe_receiver == null) {
          tmp_35 = null;
        } else {
          // Inline function 'kotlin.let' call
          var left = row.copy$default_3bk1ze_k$(VOID, VOID, tmp12_safe_receiver);
          var right = row.copy$default_3bk1ze_k$(tmp12_safe_receiver);
          tmp_35 = rightToLeft ? listOf_0([right, left]) : listOf_0([left, right]);
        }
        tmp_34 = tmp_35;
      } else {
        tmp_34 = recoveredColumns;
      }
      var recovered = tmp_34;
      if (!(recovered == null)) {
        var tmp_36;
        if (!(recoveredColumns == null) && rows.get_size_woubt6_k$() === 3 && index_0 === get_lastIndex_2(rows) && recoveredRows === 0 && output.get_size_woubt6_k$() >= 4) {
          tmp_36 = rowDetector.recoverSingleStackedColumn_5knyux_k$(row, recoveredColumns, available);
        } else {
          tmp_36 = null;
        }
        var refined = tmp_36;
        var accepted = refined == null ? recovered : refined;
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('tier', row, 'recover', 'accepted ' + accepted.get_size_woubt6_k$() + ' substantial panels in reading order'));
        if (!(refined == null)) {
          if (trace == null)
            null;
          else
            trace(new PanelDebugEvent('nested-row', row, 'accept', 'one independently validated horizontal seam in recovered column'));
        }
        output.addAll_h3ej1q_k$(accepted);
        recoveredRows = recoveredRows + 1 | 0;
      } else {
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('tier', row, 'keep', 'no safe alternative column split'));
        output.add_utx5q5_k$(row);
      }
    }
  }
  var absorbedRuledTail = false;
  if (rows.get_size_woubt6_k$() >= 2 && output.get_size_woubt6_k$() >= 2) {
    var tail = last(output);
    var before = output.get_c1px32_k$(get_lastIndex_2(output) - 1 | 0);
    var precedingRow = rows.get_c1px32_k$(get_lastIndex_2(rows) - 1 | 0);
    if (tail.equals(last(rows)) && tail.left_1 === 0 && tail.right_1 === width && tail.bottom_1 === height && before.left_1 === 0 && before.right_1 === width && before.top_1 === precedingRow.top_1 && before.bottom_1 === tail.top_1 && !detector.isSparseRow_wmoo6z_k$(before) && detector.isVerySparseRuledTail_fuaqgd_k$(tail)) {
      output.set_82063s_k$(get_lastIndex_2(output) - 1 | 0, before.copy$default_3bk1ze_k$(VOID, VOID, VOID, tail.bottom_1));
      output.removeAt_6niowx_k$(get_lastIndex_2(output));
      absorbedRuledTail = true;
      if (trace == null)
        null;
      else
        trace(new PanelDebugEvent('tier', tail, 'absorb', 'near-empty terminal border attached to full-width illustrated row'));
    }
  }
  var consolidated = this.consolidateShallowDialogueStrip_9419xe_k$(width, height, grayscale, rows, output, rightToLeft, trace);
  if (!(consolidated.get_size_woubt6_k$() === output.get_size_woubt6_k$())) {
    output.clear_j9egeb_k$();
    output.addAll_h3ej1q_k$(consolidated);
  }
  var wholeBubblePanels = this.coalesceShallowSameColumnFragment_5sqcjy_k$(width, height, grayscale, output, trace);
  if (!(wholeBubblePanels.get_size_woubt6_k$() === output.get_size_woubt6_k$())) {
    output.clear_j9egeb_k$();
    output.addAll_h3ej1q_k$(wholeBubblePanels);
  }
  var coalescedEdges = this.coalesceSparsePageEdgeStrip_na677m_k$(width, height, grayscale, output, trace);
  var absorbedPageEdge = !(coalescedEdges.get_size_woubt6_k$() === output.get_size_woubt6_k$());
  if (absorbedPageEdge) {
    output.clear_j9egeb_k$();
    output.addAll_h3ej1q_k$(coalescedEdges);
  }
  if ((absorbedRuledTail || absorbedShortFooter || absorbedPageEdge) && output.get_size_woubt6_k$() === 1 && coversEntirePage(this, output, width, height)) {
    var edgeZoom = absorbedPageEdge && !absorbedRuledTail && !absorbedShortFooter && rows.get_size_woubt6_k$() === 2 && !detector.isSparseRow_wmoo6z_k$(single(output));
    return new PanelPlan(output, false, edgeZoom ? 'sparse page edge absorbed; guarded zoom allowed' : 'illustrated row with absorbed terminal border', !edgeZoom, edgeZoom);
  }
  var tmp_37;
  var containsArg_2 = output.get_size_woubt6_k$();
  if (!(2 <= containsArg_2 ? containsArg_2 <= 32 : false)) {
    tmp_37 = true;
  } else {
    tmp_37 = !coversEntirePage(this, output, width, height);
  }
  if (tmp_37) {
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var recovered_0 = recoverSlantedPaleGutter(this, width, height, grayscale, rightToLeft);
      if (!(recovered_0 == null)) {
        var why_1 = 'two safe overlapping rectangular views along a slanted pale gutter';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_1));
        return new PanelPlan(recovered_0, false, why_1);
      }
    }
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1) {
      var axis = detector.recoverDarkGutter$default_5t34f1_k$(whole, true);
      if (!(axis == null)) {
        var why_2 = 'two illustrated rows divided by a validated dark gutter';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_2));
        return new PanelPlan(listOf_0([whole.copy$default_3bk1ze_k$(VOID, VOID, VOID, axis), whole.copy$default_3bk1ze_k$(VOID, axis)]), false, why_2);
      }
    }
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var angled = recoverSlantedHorizontalRails(this, width, height, grayscale);
      if (!(angled == null)) {
        var why_3 = 'strong slanted horizontal frame rails with overlapping protected rows';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_3));
        return new PanelPlan(angled, false, why_3);
      }
    }
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var framedAxis = detector.recoverDarkGutter_t58v6e_k$(whole, true, true);
      if (!(framedAxis == null)) {
        var why_4 = 'strong black framed horizontal divider with two illustrated regions';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_4));
        return new PanelPlan(listOf_0([whole.copy$default_3bk1ze_k$(VOID, VOID, VOID, framedAxis), whole.copy$default_3bk1ze_k$(VOID, framedAxis)]), false, why_4);
      }
    }
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var paired = this.recoverPairedSlantedFramedRows_grclst_k$(width, height, grayscale);
      if (!(paired == null)) {
        var why_5 = 'two strong parallel slanted frame rails with three illustrated story zones';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_5));
        return new PanelPlan(paired, false, why_5);
      }
    }
    if (output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var frames = this.recoverFrameEvidenceViews_hwe2g9_k$(width, height, grayscale, rightToLeft, trace);
      if (!(frames == null)) {
        var why_6 = 'background-relative framed components with shared-balloon safety';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_6));
        return new PanelPlan(frames, false, why_6);
      }
    }
    if (allowOverlapRescue && output.get_size_woubt6_k$() === 1 && rows.get_size_woubt6_k$() === 1 && !detector.isSparseRow_wmoo6z_k$(whole)) {
      var overlapViews = this.recoverOverlappingRowViews_9c5ae4_k$(width, height, grayscale, rightToLeft, trace);
      if (!(overlapViews == null)) {
        var why_7 = 'experimental last-resort overlapping reading rows';
        if (trace == null)
          null;
        else
          trace(new PanelDebugEvent('page', whole, 'accept', why_7));
        return new PanelPlan(overlapViews, false, why_7);
      }
    }
    return detect$fallback(trace, whole, 'no validated rows or panels');
  }
  var reviewed = PanelFragmentSecondLook_instance.review_sr0ck7_k$(width, height, grayscale, output, rightToLeft, trace);
  var tmp_38;
  var tmp_39;
  var containsArg_3 = reviewed.get_size_woubt6_k$();
  if (2 <= containsArg_3 ? containsArg_3 <= 32 : false) {
    tmp_39 = coversEntirePage(this, reviewed, width, height);
  } else {
    tmp_39 = false;
  }
  if (tmp_39) {
    tmp_38 = reviewed;
  } else {
    tmp_38 = output;
  }
  var finalRegions = tmp_38;
  var reason = (recoveredRows > 0 ? 'row-first partition with rejected-row column recovery' : 'row-first partition with per-row panel fallback') + (!equals(finalRegions, output) ? '; conservative fragment/inner-gutter review' : '');
  if (trace == null)
    null;
  else
    trace(new PanelDebugEvent('page', whole, 'accept', reason));
  return new PanelPlan(finalRegions, false, reason);
};
protoOf(PanelDetectionCore).detect$default_mtafm3_k$ = function (width, height, grayscale, rightToLeft, allowOverlapRescue, trace, $super) {
  trace = trace === VOID ? null : trace;
  return $super === VOID ? this.detect_it2ey2_k$(width, height, grayscale, rightToLeft, allowOverlapRescue, trace) : $super.detect_it2ey2_k$.call(this, width, height, grayscale, rightToLeft, allowOverlapRescue, trace);
};
protoOf(PanelDetectionCore).recoverPairedSlantedFramedRows_grclst_k$ = function (width, height, gray) {
  var tmp;
  var tmp_0;
  var tmp_1;
  if (!(160 <= width ? width <= 1024 : false) || !(200 <= height ? height <= 1024 : false)) {
    tmp_1 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(height));
    tmp_1 = compare(tmp$ret$0, new Long(1048576, 0)) > 0;
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    var tmp_2 = fromInt(height);
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(width);
    var tmp$ret$1 = multiply(this_1, fromInt(3));
    tmp_0 = compare(tmp_2, tmp$ret$1) > 0;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    tmp = !(gray.length === imul_0(width, height));
  }
  if (tmp)
    return null;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = width / 80 | 0;
  var xStep = Math.max(3, b);
  // Inline function 'kotlin.collections.mutableListOf' call
  var proposals = ArrayList_init_$Create$();
  var inductionVariable = -20;
  var last = getProgressionLastElement(-20, 20, 2);
  if (inductionVariable <= last)
    $l$loop: do {
      var tilt = inductionVariable;
      inductionVariable = inductionVariable + 2 | 0;
      if (abs_0(tilt) < 6)
        continue $l$loop;
      var halfTravel = (imul_0(width, abs_0(tilt)) + 199 | 0) / 200 | 0;
      var nestedFirst = imul_0(height, 18) / 100 | 0;
      var nestedLast = imul_0(height, 82) / 100 | 0;
      var inductionVariable_0 = nestedFirst;
      var last_0 = getProgressionLastElement(nestedFirst, nestedLast, 4);
      if (inductionVariable_0 <= last_0)
        $l$loop_3: do {
          var center = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 4 | 0;
          if ((center - halfTravel | 0) < (imul_0(height, 14) / 100 | 0) || (center + halfTravel | 0) > (imul_0(height, 86) / 100 | 0))
            continue $l$loop_3;
          var dark = 0;
          var paleBefore = 0;
          var paleAfter = 0;
          var count = 0;
          var progression = step(until(8, width - 8 | 0), xStep);
          var inductionVariable_1 = progression.first_1;
          var last_1 = progression.last_1;
          var step_0 = progression.step_1;
          if (step_0 > 0 && inductionVariable_1 <= last_1 || (step_0 < 0 && last_1 <= inductionVariable_1))
            $l$loop_1: do {
              var x = inductionVariable_1;
              inductionVariable_1 = inductionVariable_1 + step_0 | 0;
              var y = center + (imul_0(x - (width / 2 | 0) | 0, tilt) / 100 | 0) | 0;
              if ((y - 10 | 0) <= 0 || (y + 10 | 0) >= height)
                continue $l$loop_1;
              var nearBlack = false;
              var inductionVariable_2 = -3;
              if (inductionVariable_2 <= 3)
                $l$loop_2: do {
                  var offset = inductionVariable_2;
                  inductionVariable_2 = inductionVariable_2 + 1 | 0;
                  if ((gray[imul_0(y + offset | 0, width) + x | 0] & 255) < 115) {
                    nearBlack = true;
                    break $l$loop_2;
                  }
                }
                 while (inductionVariable_2 <= 3);
              if (nearBlack) {
                dark = dark + 1 | 0;
              }
              if ((gray[imul_0(y - 9 | 0, width) + x | 0] & 255) > 242) {
                paleBefore = paleBefore + 1 | 0;
              }
              if ((gray[imul_0(y + 9 | 0, width) + x | 0] & 255) > 242) {
                paleAfter = paleAfter + 1 | 0;
              }
              count = count + 1 | 0;
            }
             while (!(x === last_1));
          var tmp_3;
          var tmp_4;
          if (count < 25 || imul_0(dark, 100) < imul_0(count, 90)) {
            tmp_4 = true;
          } else {
            var tmp0 = paleBefore;
            // Inline function 'kotlin.comparisons.maxOf' call
            var b_0 = paleAfter;
            var tmp$ret$4 = Math.max(tmp0, b_0);
            tmp_4 = imul_0(tmp$ret$4, 100) < imul_0(count, 90);
          }
          if (tmp_4) {
            tmp_3 = true;
          } else {
            var tmp0_0 = paleBefore;
            // Inline function 'kotlin.comparisons.minOf' call
            var b_1 = paleAfter;
            var tmp$ret$5 = Math.min(tmp0_0, b_1);
            tmp_3 = imul_0(tmp$ret$5, 100) < imul_0(count, 30);
          }
          if (tmp_3)
            continue $l$loop_3;
          var tmp_5 = imul_0(dark, 100) / count | 0;
          var tmp0_1 = paleBefore;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_2 = paleAfter;
          var tmp$ret$6 = Math.max(tmp0_1, b_2);
          var score = tmp_5 + (imul_0(tmp$ret$6, 100) / count | 0) | 0;
          proposals.add_utx5q5_k$(new PanelDetectionCore$recoverPairedSlantedFramedRows$Rail(center, tilt, halfTravel, score));
        }
         while (!(center === last_0));
    }
     while (!(tilt === last));
  if (proposals.get_size_woubt6_k$() < 2)
    return null;
  // Inline function 'kotlin.collections.mutableListOf' call
  var rails = ArrayList_init_$Create$();
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp_6 = PanelDetectionCore$recoverPairedSlantedFramedRows$lambda;
  // Inline function 'kotlin.comparisons.thenByDescending' call
  var this_2 = new sam$kotlin_Comparator$0_9(tmp_6);
  var tmp_7 = PanelDetectionCore$recoverPairedSlantedFramedRows$lambda_0(this_2);
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_3 = new sam$kotlin_Comparator$0_9(tmp_7);
  var tmp_8 = PanelDetectionCore$recoverPairedSlantedFramedRows$lambda_1(this_3);
  var tmp$ret$10 = new sam$kotlin_Comparator$0_9(tmp_8);
  var _iterator__ex2g4s = sortedWith(proposals, tmp$ret$10).iterator_jk1svi_k$();
  $l$loop_4: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var proposal = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$11;
    $l$block_0: {
      // Inline function 'kotlin.collections.none' call
      var tmp_9;
      if (isInterface(rails, Collection)) {
        tmp_9 = rails.isEmpty_y1axqb_k$();
      } else {
        tmp_9 = false;
      }
      if (tmp_9) {
        tmp$ret$11 = true;
        break $l$block_0;
      }
      var _iterator__ex2g4s_0 = rails.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s_0.next_20eer_k$();
        var tmp_10 = abs_0(element.center_1 - proposal.center_1 | 0);
        // Inline function 'kotlin.comparisons.maxOf' call
        var b_3 = height / 24 | 0;
        if (tmp_10 < Math.max(24, b_3)) {
          tmp$ret$11 = false;
          break $l$block_0;
        }
      }
      tmp$ret$11 = true;
    }
    if (tmp$ret$11) {
      rails.add_utx5q5_k$(proposal);
    }
    if (rails.get_size_woubt6_k$() >= 24)
      break $l$loop_4;
  }
  if (rails.get_size_woubt6_k$() < 2)
    return null;
  var best = null;
  var bestScore = -1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_4 = height / 40 | 0;
  var middleMargin = Math.max(10, b_4);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_5 = height / 15 | 0;
  var outerMargin = Math.max(25, b_5);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_6 = height / 50 | 0;
  var overlapGuard = Math.max(8, b_6);
  var inductionVariable_3 = 0;
  var last_2 = rails.get_size_woubt6_k$() - 1 | 0;
  if (inductionVariable_3 <= last_2)
    do {
      var i = inductionVariable_3;
      inductionVariable_3 = inductionVariable_3 + 1 | 0;
      var inductionVariable_4 = i + 1 | 0;
      var last_3 = rails.get_size_woubt6_k$();
      if (inductionVariable_4 < last_3)
        $l$loop_8: do {
          var j = inductionVariable_4;
          inductionVariable_4 = inductionVariable_4 + 1 | 0;
          var a = rails.get_c1px32_k$(i);
          var b_7 = rails.get_c1px32_k$(j);
          if (imul_0(a.tilt_1, b_7.tilt_1) <= 0 || abs_0(a.tilt_1 - b_7.tilt_1 | 0) > 4)
            continue $l$loop_8;
          var upper = a.center_1 <= b_7.center_1 ? a : b_7;
          var lower = a.center_1 <= b_7.center_1 ? b_7 : a;
          var tmp_11 = lower.center_1 - upper.center_1 | 0;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_8 = height / 9 | 0;
          if (tmp_11 < Math.max(60, b_8))
            continue $l$loop_8;
          if (!recoverPairedSlantedFramedRows$illustrated(height, width, gray, 0, upper.center_1 - outerMargin | 0) || !recoverPairedSlantedFramedRows$illustrated(height, width, gray, upper.center_1 + middleMargin | 0, lower.center_1 - middleMargin | 0) || !recoverPairedSlantedFramedRows$illustrated(height, width, gray, lower.center_1 + outerMargin | 0, height))
            continue $l$loop_8;
          var firstBottom = coerceAtMost_0((upper.center_1 + upper.halfTravel_1 | 0) + overlapGuard | 0, height);
          var middleTop = coerceAtLeast((upper.center_1 - upper.halfTravel_1 | 0) - overlapGuard | 0, 0);
          var middleBottom = coerceAtMost_0((lower.center_1 + lower.halfTravel_1 | 0) + overlapGuard | 0, height);
          var lastTop = coerceAtLeast((lower.center_1 - lower.halfTravel_1 | 0) - overlapGuard | 0, 0);
          if (firstBottom <= (height / 10 | 0) || (middleBottom - middleTop | 0) <= (height / 10 | 0) || (height - lastTop | 0) <= (height / 10 | 0) || middleTop >= firstBottom || lastTop >= middleBottom)
            continue $l$loop_8;
          var score_0 = upper.score_1 + lower.score_1 | 0;
          if (score_0 > bestScore) {
            bestScore = score_0;
            best = listOf_0([new PageRegion(0, 0, width, firstBottom), new PageRegion(0, middleTop, width, middleBottom), new PageRegion(0, lastTop, width, height)]);
          }
        }
         while (inductionVariable_4 < last_3);
    }
     while (inductionVariable_3 <= last_2);
  return best;
};
protoOf(PanelDetectionCore).detectRows_x41qn_k$ = function (width, height, grayscale, trace) {
  var tmp;
  if (width > 0 && height > 0) {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(width);
    var tmp$ret$0 = multiply(this_0, fromInt(height));
    tmp = compare(tmp$ret$0, new Long(1048576, 0)) <= 0;
  } else {
    tmp = false;
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!tmp) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(width, height))) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  var whole = new PageRegion(0, 0, width, height);
  var detector = new Detector(width, height, grayscale, trace);
  var rows = detector.partitionRows_fd5xew_k$(whole, true, true);
  if (PairedStructure_instance.artwork_7flt11_k$(width, height, grayscale, rows)) {
    var why = 'single enclosed illustrated activity sheet; preserve composition';
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'keep', why));
    return new PanelPlan(listOf(whole), false, why, true);
  }
  var tmp1_safe_receiver = PairedStructure_instance.recover_h8vg9n_k$(width, height, grayscale, rows, true, false);
  if (tmp1_safe_receiver == null)
    null;
  else {
    // Inline function 'kotlin.let' call
    var why_0 = 'paired slanted tier borders; full-width overlapping row views';
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('page', whole, 'accept', why_0));
    return new PanelPlan(tmp1_safe_receiver, false, why_0);
  }
  var containsArg = rows.get_size_woubt6_k$();
  if (!(2 <= containsArg ? containsArg <= 32 : false))
    return detectRows$fallback(trace, whole, 'no confident horizontal rows');
  var tmp$ret$8;
  $l$block_0: {
    // Inline function 'kotlin.collections.any' call
    var tmp_0;
    if (isInterface(rows, Collection)) {
      tmp_0 = rows.isEmpty_y1axqb_k$();
    } else {
      tmp_0 = false;
    }
    if (tmp_0) {
      tmp$ret$8 = false;
      break $l$block_0;
    }
    var _iterator__ex2g4s = rows.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (!detector.hasContent_373tjo_k$(element)) {
        tmp$ret$8 = true;
        break $l$block_0;
      }
    }
    tmp$ret$8 = false;
  }
  if (tmp$ret$8)
    return detectRows$fallback(trace, whole, 'empty row');
  if (!coversEntirePage(this, rows, width, height))
    return detectRows$fallback(trace, whole, 'unsafe row coverage');
  if (trace == null)
    null;
  else
    trace(new PanelDebugEvent('page', whole, 'accept', 'validated horizontal rows (including conservative pale-gray recovery)'));
  return new PanelPlan(rows, false, 'validated horizontal rows (including conservative pale-gray recovery)');
};
protoOf(PanelDetectionCore).detectRows$default_2igdr8_k$ = function (width, height, grayscale, trace, $super) {
  trace = trace === VOID ? null : trace;
  return $super === VOID ? this.detectRows_x41qn_k$(width, height, grayscale, trace) : $super.detectRows_x41qn_k$.call(this, width, height, grayscale, trace);
};
protoOf(PanelDetectionCore).overlapPaddingPercent_hvpjj7_k$ = function (overlapPercent) {
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = (coerceIn_0(overlapPercent, 0, 30) + 1 | 0) / 2 | 0;
  var tmp$ret$0 = Math.max(1, b);
  return coerceAtMost_0(tmp$ret$0, 5);
};
protoOf(PanelDetectionCore).sourceRegions_d6uy7d_k$ = function (plan, thumbWidth, thumbHeight, sourceWidth, sourceHeight, paddingPercent) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(thumbWidth > 0 && thumbHeight > 0 && sourceWidth > 0 && sourceHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(0 <= paddingPercent ? paddingPercent <= 5 : false)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  if (plan.usedFullPageFallback_1)
    return listOf(new PageRegion(0, 0, sourceWidth, sourceHeight));
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(sourceWidth);
  // Inline function 'kotlin.Long.div' call
  var this_1 = multiply(this_0, fromInt(paddingPercent));
  var tmp$ret$7 = divide(this_1, fromInt(100));
  var padX = convertToInt(tmp$ret$7);
  // Inline function 'kotlin.Long.times' call
  var this_2 = fromInt(sourceHeight);
  // Inline function 'kotlin.Long.div' call
  var this_3 = multiply(this_2, fromInt(paddingPercent));
  var tmp$ret$9 = divide(this_3, fromInt(100));
  var padY = convertToInt(tmp$ret$9);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = sourceWidth / 80 | 0;
  var sharedX = Math.max(2, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = sourceHeight / 80 | 0;
  var sharedY = Math.max(2, b_0);
  // Inline function 'kotlin.collections.map' call
  var this_4 = plan.regions_1;
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_4, 10));
  var _iterator__ex2g4s = this_4.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    var tmp;
    var tmp_0;
    var tmp_1;
    var containsUpper = item.right_1;
    var containsArg = item.left_1;
    if (0 <= containsArg ? containsArg < containsUpper : false) {
      tmp_1 = item.right_1 <= thumbWidth;
    } else {
      tmp_1 = false;
    }
    if (tmp_1) {
      var containsUpper_0 = item.bottom_1;
      var containsArg_0 = item.top_1;
      tmp_0 = 0 <= containsArg_0 ? containsArg_0 < containsUpper_0 : false;
    } else {
      tmp_0 = false;
    }
    if (tmp_0) {
      tmp = item.bottom_1 <= thumbHeight;
    } else {
      tmp = false;
    }
    // Inline function 'kotlin.require' call
    // Inline function 'kotlin.require' call
    if (!tmp) {
      var message_1 = 'Failed requirement.';
      throw IllegalArgumentException_init_$Create$_0(toString_1(message_1));
    }
    // Inline function 'kotlin.Long.times' call
    var this_5 = fromInt(item.left_1);
    // Inline function 'kotlin.Long.div' call
    var this_6 = multiply(this_5, fromInt(sourceWidth));
    var tmp$ret$16 = divide(this_6, fromInt(thumbWidth));
    var tmp_2 = convertToInt(tmp$ret$16);
    var tmp_3;
    if (item.left_1 > 0) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_3 = Math.max(padX, sharedX);
    } else {
      tmp_3 = 0;
    }
    var tmp_4 = coerceAtLeast(tmp_2 - tmp_3 | 0, 0);
    // Inline function 'kotlin.Long.times' call
    var this_7 = fromInt(item.top_1);
    // Inline function 'kotlin.Long.div' call
    var this_8 = multiply(this_7, fromInt(sourceHeight));
    var tmp$ret$19 = divide(this_8, fromInt(thumbHeight));
    var tmp_5 = convertToInt(tmp$ret$19);
    var tmp_6;
    if (item.top_1 > 0) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_6 = Math.max(padY, sharedY);
    } else {
      tmp_6 = 0;
    }
    var tmp_7 = coerceAtLeast(tmp_5 - tmp_6 | 0, 0);
    // Inline function 'kotlin.Long.times' call
    var this_9 = fromInt(item.right_1);
    // Inline function 'kotlin.Long.plus' call
    var this_10 = multiply(this_9, fromInt(sourceWidth));
    // Inline function 'kotlin.Long.minus' call
    var this_11 = add(this_10, fromInt(thumbWidth));
    // Inline function 'kotlin.Long.div' call
    var this_12 = subtract(this_11, fromInt(1));
    var tmp$ret$24 = divide(this_12, fromInt(thumbWidth));
    var tmp_8 = convertToInt(tmp$ret$24);
    var tmp_9;
    if (item.right_1 < thumbWidth) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_9 = Math.max(padX, sharedX);
    } else {
      tmp_9 = 0;
    }
    var tmp_10 = coerceAtMost_0(tmp_8 + tmp_9 | 0, sourceWidth);
    // Inline function 'kotlin.Long.times' call
    var this_13 = fromInt(item.bottom_1);
    // Inline function 'kotlin.Long.plus' call
    var this_14 = multiply(this_13, fromInt(sourceHeight));
    // Inline function 'kotlin.Long.minus' call
    var this_15 = add(this_14, fromInt(thumbHeight));
    // Inline function 'kotlin.Long.div' call
    var this_16 = subtract(this_15, fromInt(1));
    var tmp$ret$29 = divide(this_16, fromInt(thumbHeight));
    var tmp_11 = convertToInt(tmp$ret$29);
    var tmp_12;
    if (item.bottom_1 < thumbHeight) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_12 = Math.max(padY, sharedY);
    } else {
      tmp_12 = 0;
    }
    var tmp$ret$31 = new PageRegion(tmp_4, tmp_7, tmp_10, coerceAtMost_0(tmp_11 + tmp_12 | 0, sourceHeight));
    destination.add_utx5q5_k$(tmp$ret$31);
  }
  return destination;
};
var PanelDetectionCore_instance;
function PanelDetectionCore_getInstance() {
  return PanelDetectionCore_instance;
}
function Leaf(region) {
  Node.call(this);
  this.region_1 = region;
}
protoOf(Leaf).toString = function () {
  return 'Leaf(region=' + this.region_1.toString() + ')';
};
protoOf(Leaf).hashCode = function () {
  return this.region_1.hashCode();
};
protoOf(Leaf).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Leaf))
    return false;
  if (!this.region_1.equals(other.region_1))
    return false;
  return true;
};
function Split(horizontal, first, second) {
  Node.call(this);
  this.horizontal_1 = horizontal;
  this.first_1 = first;
  this.second_1 = second;
}
protoOf(Split).toString = function () {
  return 'Split(horizontal=' + this.horizontal_1 + ', first=' + toString_1(this.first_1) + ', second=' + toString_1(this.second_1) + ')';
};
protoOf(Split).hashCode = function () {
  var result = getBooleanHashCode(this.horizontal_1);
  result = imul_0(result, 31) + hashCode_0(this.first_1) | 0;
  result = imul_0(result, 31) + hashCode_0(this.second_1) | 0;
  return result;
};
protoOf(Split).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Split))
    return false;
  if (!(this.horizontal_1 === other.horizontal_1))
    return false;
  if (!equals(this.first_1, other.first_1))
    return false;
  if (!equals(this.second_1, other.second_1))
    return false;
  return true;
};
function Node() {
}
function flatten$visit($rightToLeft, n) {
  var tmp;
  if (n instanceof Leaf) {
    tmp = listOf(n.region_1);
  } else {
    if (n instanceof Split) {
      tmp = n.horizontal_1 ? plus(flatten$visit($rightToLeft, n.first_1), flatten$visit($rightToLeft, n.second_1)) : $rightToLeft ? plus(flatten$visit($rightToLeft, n.second_1), flatten$visit($rightToLeft, n.first_1)) : plus(flatten$visit($rightToLeft, n.first_1), flatten$visit($rightToLeft, n.second_1));
    } else {
      noWhenBranchMatchedException();
    }
  }
  return tmp;
}
function PanelReadingOrder() {
}
protoOf(PanelReadingOrder).flatten_tk1v8l_k$ = function (node, rightToLeft) {
  return flatten$visit(rightToLeft, node);
};
var PanelReadingOrder_instance;
function PanelReadingOrder_getInstance() {
  return PanelReadingOrder_instance;
}
function Seam(middle, slope, score) {
  this.middle_1 = middle;
  this.slope_1 = slope;
  this.score_1 = score;
}
protoOf(Seam).low_4m3nus_k$ = function (span) {
  return (this.middle_1 - roundToInt(imul_0(abs_0(this.slope_1), span) / 200.0) | 0) - 1 | 0;
};
protoOf(Seam).high_32wd56_k$ = function (span) {
  return (this.middle_1 + roundToInt(imul_0(abs_0(this.slope_1), span) / 200.0) | 0) + 1 | 0;
};
protoOf(Seam).toString = function () {
  return 'Seam(middle=' + this.middle_1 + ', slope=' + this.slope_1 + ', score=' + this.score_1 + ')';
};
protoOf(Seam).hashCode = function () {
  var result = this.middle_1;
  result = imul_0(result, 31) + this.slope_1 | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.score_1) | 0;
  return result;
};
protoOf(Seam).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Seam))
    return false;
  if (!(this.middle_1 === other.middle_1))
    return false;
  if (!(this.slope_1 === other.slope_1))
    return false;
  if (!equals(this.score_1, other.score_1))
    return false;
  return true;
};
function seams($this, w, h, gray, horizontal, start, end, maxSlope) {
  var axis = horizontal ? h : w;
  var span = end - start | 0;
  if (span < 100 || axis < 120)
    return emptyList();
  var a = start + (imul_0(span, 8) / 100 | 0) | 0;
  var b = end - (imul_0(span, 8) / 100 | 0) | 0;
  var center = (start + end | 0) / 2.0;
  var first = imul_0(axis, 14) / 100 | 0;
  var last = imul_0(axis, 86) / 100 | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(axis, 8) / 1000 | 0;
  var gapMin = Math.max(5, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = imul_0(axis, 5) / 100 | 0;
  var gapMax = Math.max(10, b_1);
  // Inline function 'kotlin.collections.mutableListOf' call
  var possible = ArrayList_init_$Create$();
  var inductionVariable = -maxSlope | 0;
  if (inductionVariable <= maxSlope)
    do {
      var s = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var dark = new Float64Array(axis);
      var pale = new Float64Array(axis);
      var tmp = 0;
      var tmp_0 = ((b - a | 0) + 1 | 0) / 2 | 0;
      var tmp_1 = new Int32Array(tmp_0);
      while (tmp < tmp_0) {
        var tmp_2 = tmp;
        tmp_1[tmp_2] = roundToInt(((a + imul_0(tmp_2, 2) | 0) - center) * s / 100.0);
        tmp = tmp + 1 | 0;
      }
      var offsets = tmp_1;
      var inductionVariable_0 = first;
      if (inductionVariable_0 < last)
        do {
          var m = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var d = 0;
          var p = 0;
          var n = 0;
          var inductionVariable_1 = 0;
          var last_0 = offsets.length - 1 | 0;
          if (inductionVariable_1 <= last_0)
            $l$loop: do {
              var i = inductionVariable_1;
              inductionVariable_1 = inductionVariable_1 + 1 | 0;
              var v = m + offsets[i] | 0;
              if (!(0 <= v ? v < axis : false))
                continue $l$loop;
              var q = a + imul_0(i, 2) | 0;
              var value = gray[horizontal ? imul_0(v, w) + q | 0 : imul_0(q, w) + v | 0] & 255;
              if (value < 140) {
                d = d + 1 | 0;
              }
              if (value >= 235) {
                p = p + 1 | 0;
              }
              n = n + 1 | 0;
            }
             while (inductionVariable_1 <= last_0);
          if (n === offsets.length && n > 0) {
            dark[m] = d / n;
            pale[m] = p / n;
          }
        }
         while (inductionVariable_0 < last);
      var inductionVariable_2 = first;
      if (inductionVariable_2 < last)
        do {
          var i_0 = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + 1 | 0;
          if (dark[i_0] >= 0.68) {
            var inductionVariable_3 = i_0 + gapMin | 0;
            var tmp0 = last - 1 | 0;
            // Inline function 'kotlin.comparisons.minOf' call
            var b_2 = i_0 + gapMax | 0;
            var last_1 = Math.min(tmp0, b_2);
            if (inductionVariable_3 <= last_1)
              do {
                var j = inductionVariable_3;
                inductionVariable_3 = inductionVariable_3 + 1 | 0;
                if (dark[j] >= 0.68) {
                  var m_0 = (i_0 + j | 0) / 2 | 0;
                  var tmp0_0 = numberRangeToNumber(m_0 - 2 | 0, m_0 + 2 | 0);
                  var tmp$ret$5;
                  $l$block_0: {
                    // Inline function 'kotlin.collections.all' call
                    var tmp_3;
                    if (isInterface(tmp0_0, Collection)) {
                      tmp_3 = tmp0_0.isEmpty_y1axqb_k$();
                    } else {
                      tmp_3 = false;
                    }
                    if (tmp_3) {
                      tmp$ret$5 = true;
                      break $l$block_0;
                    }
                    var inductionVariable_4 = tmp0_0.first_1;
                    var last_2 = tmp0_0.last_1;
                    if (inductionVariable_4 <= last_2)
                      do {
                        var element = inductionVariable_4;
                        inductionVariable_4 = inductionVariable_4 + 1 | 0;
                        if (!(pale[element] >= 0.8)) {
                          tmp$ret$5 = false;
                          break $l$block_0;
                        }
                      }
                       while (!(element === last_2));
                    tmp$ret$5 = true;
                  }
                  if (tmp$ret$5) {
                    var tmp0_1 = dark[i_0];
                    // Inline function 'kotlin.comparisons.minOf' call
                    var b_3 = dark[j];
                    var tmp$ret$7 = Math.min(tmp0_1, b_3);
                    possible.add_utx5q5_k$(new Seam(m_0, s, tmp$ret$7 + pale[m_0] * 0.2));
                  }
                }
              }
               while (!(j === last_1));
          }
        }
         while (inductionVariable_2 < last);
    }
     while (!(s === maxSlope));
  // Inline function 'kotlin.collections.mutableListOf' call
  var chosen = ArrayList_init_$Create$();
  // Inline function 'kotlin.collections.sortedByDescending' call
  // Inline function 'kotlin.comparisons.compareByDescending' call
  var tmp_4 = PairedStructure$seams$lambda;
  var tmp$ret$9 = new sam$kotlin_Comparator$0_11(tmp_4);
  var _iterator__ex2g4s = sortedWith(possible, tmp$ret$9).iterator_jk1svi_k$();
  $l$loop_0: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var s_0 = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$11;
    $l$block_2: {
      // Inline function 'kotlin.collections.none' call
      var tmp_5;
      if (isInterface(chosen, Collection)) {
        tmp_5 = chosen.isEmpty_y1axqb_k$();
      } else {
        tmp_5 = false;
      }
      if (tmp_5) {
        tmp$ret$11 = true;
        break $l$block_2;
      }
      var _iterator__ex2g4s_0 = chosen.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
        if (abs_0(element_0.middle_1 - s_0.middle_1 | 0) < (imul_0(axis, 8) / 100 | 0)) {
          tmp$ret$11 = false;
          break $l$block_2;
        }
      }
      tmp$ret$11 = true;
    }
    if (tmp$ret$11) {
      chosen.add_utx5q5_k$(s_0);
    }
    if (chosen.get_size_woubt6_k$() > 3)
      break $l$loop_0;
  }
  // Inline function 'kotlin.collections.sortedBy' call
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_6 = PairedStructure$seams$lambda_0;
  var tmp$ret$13 = new sam$kotlin_Comparator$0_11(tmp_6);
  return sortedWith(chosen, tmp$ret$13);
}
function sam$kotlin_Comparator$0_11(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_11).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_11).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_11).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_11).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_11).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function recover$ends(row, center, $w, s) {
  var a = s.middle_1 + roundToInt((row.top_1 - center) * s.slope_1 / 100) | 0;
  var b = s.middle_1 + roundToInt((row.bottom_1 - center) * s.slope_1 / 100) | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var tmp$ret$0 = Math.min(a, b);
  var tmp = coerceIn_0(tmp$ret$0 - 1 | 0, 1, $w - 1 | 0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var tmp$ret$1 = Math.max(a, b);
  return to(tmp, coerceIn_0(tmp$ret$1 + 1 | 0, 1, $w - 1 | 0));
}
function artwork$dark($gray, $w, x, y) {
  return ($gray[imul_0(y, $w) + x | 0] & 255) < 140;
}
function artwork$fraction($w, $gray, t, b) {
  var n = 0;
  var d = 0;
  var progression = step(until(t, b), 2);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var progression_0 = step(until(imul_0($w, 8) / 100 | 0, imul_0($w, 92) / 100 | 0), 2);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          n = n + 1 | 0;
          if (artwork$dark($gray, $w, x, y)) {
            d = d + 1 | 0;
          }
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  return d / n;
}
function artwork$rail($w, $h, $gray, horizontal, at) {
  var span = horizontal ? $w : $h;
  var n = 0;
  var hits = 0;
  var progression = step(until(span / 10 | 0, imul_0(span, 9) / 10 | 0), 2);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var q = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      n = n + 1 | 0;
      var tmp0 = numberRangeToNumber(-1, 1);
      var tmp$ret$0;
      $l$block_0: {
        // Inline function 'kotlin.collections.any' call
        var tmp;
        if (isInterface(tmp0, Collection)) {
          tmp = tmp0.isEmpty_y1axqb_k$();
        } else {
          tmp = false;
        }
        if (tmp) {
          tmp$ret$0 = false;
          break $l$block_0;
        }
        var inductionVariable_0 = tmp0.first_1;
        var last_0 = tmp0.last_1;
        if (inductionVariable_0 <= last_0)
          do {
            var element = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            var d = element;
            if (horizontal ? artwork$dark($gray, $w, q, at + d | 0) : artwork$dark($gray, $w, at + d | 0, q)) {
              tmp$ret$0 = true;
              break $l$block_0;
            }
          }
           while (!(element === last_0));
        tmp$ret$0 = false;
      }
      if (tmp$ret$0) {
        hits = hits + 1 | 0;
      }
    }
     while (!(q === last));
  return hits / n;
}
function artwork$maxRail($h, $w, $gray, horizontal, from, to) {
  var n = horizontal ? $h : $w;
  // Inline function 'kotlin.collections.maxOf' call
  var iterator = until(imul_0(n, from) / 100 | 0, imul_0(n, to) / 100 | 0).iterator_jk1svi_k$();
  if (!iterator.hasNext_bitz1p_k$())
    throw NoSuchElementException_init_$Create$();
  var it = iterator.next_20eer_k$();
  var maxValue = artwork$rail($w, $h, $gray, horizontal, it);
  while (iterator.hasNext_bitz1p_k$()) {
    var it_0 = iterator.next_20eer_k$();
    var v = artwork$rail($w, $h, $gray, horizontal, it_0);
    // Inline function 'kotlin.comparisons.maxOf' call
    var a = maxValue;
    maxValue = Math.max(a, v);
  }
  return maxValue;
}
function PairedStructure$seams$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = b.score_1;
  var tmp$ret$1 = a.score_1;
  return compareValues(tmp, tmp$ret$1);
}
function PairedStructure$seams$lambda_0(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.middle_1;
  var tmp$ret$1 = b.middle_1;
  return compareValues(tmp, tmp$ret$1);
}
function PairedStructure() {
}
protoOf(PairedStructure).recover_h8vg9n_k$ = function (w, h, gray, rows, rtl, panels) {
  var tmp;
  var tmp_0;
  var tmp_1;
  var tmp_2;
  if (w < 300 || h < 420) {
    tmp_2 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(h);
    var tmp_3 = multiply(this_0, fromInt(10));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(w);
    var tmp$ret$1 = multiply(this_1, fromInt(12));
    tmp_2 = compare(tmp_3, tmp$ret$1) < 0;
  }
  if (tmp_2) {
    tmp_1 = true;
  } else {
    var containsArg = rows.get_size_woubt6_k$();
    tmp_1 = !(2 <= containsArg ? containsArg <= 4 : false);
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    var tmp$ret$2;
    $l$block_0: {
      // Inline function 'kotlin.collections.none' call
      var tmp_4;
      if (isInterface(rows, Collection)) {
        tmp_4 = rows.isEmpty_y1axqb_k$();
      } else {
        tmp_4 = false;
      }
      if (tmp_4) {
        tmp$ret$2 = true;
        break $l$block_0;
      }
      var _iterator__ex2g4s = rows.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        // Inline function 'kotlin.Long.times' call
        var this_2 = fromInt(element.get_height_e7t92o_k$());
        var tmp$ret$3 = multiply(this_2, fromInt(2));
        if (compare(tmp$ret$3, fromInt(h)) > 0) {
          tmp$ret$2 = false;
          break $l$block_0;
        }
      }
      tmp$ret$2 = true;
    }
    tmp_0 = tmp$ret$2;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    tmp = imul_0(last(rows).get_height_e7t92o_k$(), 100) > imul_0(h, 9);
  }
  if (tmp)
    return null;
  var hs = seams(this, w, h, gray, true, 0, w, 15);
  var tmp_5;
  var tmp_6;
  if (!(hs.get_size_woubt6_k$() === 2)) {
    tmp_6 = true;
  } else {
    var tmp$ret$5;
    $l$block_2: {
      // Inline function 'kotlin.collections.none' call
      var tmp_7;
      if (isInterface(hs, Collection)) {
        tmp_7 = hs.isEmpty_y1axqb_k$();
      } else {
        tmp_7 = false;
      }
      if (tmp_7) {
        tmp$ret$5 = true;
        break $l$block_2;
      }
      var _iterator__ex2g4s_0 = hs.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
        var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
        if (abs_0(element_0.slope_1) >= 5) {
          tmp$ret$5 = false;
          break $l$block_2;
        }
      }
      tmp$ret$5 = true;
    }
    tmp_6 = tmp$ret$5;
  }
  if (tmp_6) {
    tmp_5 = true;
  } else {
    tmp_5 = imul_0(hs.get_c1px32_k$(0).slope_1, hs.get_c1px32_k$(1).slope_1) >= 0;
  }
  if (tmp_5)
    return null;
  var bands = listOf_0([new PageRegion(0, 0, w, hs.get_c1px32_k$(0).high_32wd56_k$(w)), new PageRegion(0, hs.get_c1px32_k$(0).low_4m3nus_k$(w), w, hs.get_c1px32_k$(1).high_32wd56_k$(w)), new PageRegion(0, hs.get_c1px32_k$(1).low_4m3nus_k$(w), w, h)]);
  var tmp$ret$7;
  $l$block_4: {
    // Inline function 'kotlin.collections.any' call
    var tmp_8;
    if (isInterface(bands, Collection)) {
      tmp_8 = bands.isEmpty_y1axqb_k$();
    } else {
      tmp_8 = false;
    }
    if (tmp_8) {
      tmp$ret$7 = false;
      break $l$block_4;
    }
    var _iterator__ex2g4s_1 = bands.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
      var element_1 = _iterator__ex2g4s_1.next_20eer_k$();
      if (element_1.get_height_e7t92o_k$() < (h / 6 | 0)) {
        tmp$ret$7 = true;
        break $l$block_4;
      }
    }
    tmp$ret$7 = false;
  }
  if (tmp$ret$7)
    return null;
  var cores = listOf_0([to(0, hs.get_c1px32_k$(0).low_4m3nus_k$(w)), to(hs.get_c1px32_k$(0).high_32wd56_k$(w), hs.get_c1px32_k$(1).low_4m3nus_k$(w)), to(hs.get_c1px32_k$(1).high_32wd56_k$(w), last(rows).top_1)]);
  var tmp$ret$9;
  $l$block_6: {
    // Inline function 'kotlin.collections.any' call
    var tmp_9;
    if (isInterface(cores, Collection)) {
      tmp_9 = cores.isEmpty_y1axqb_k$();
    } else {
      tmp_9 = false;
    }
    if (tmp_9) {
      tmp$ret$9 = false;
      break $l$block_6;
    }
    var _iterator__ex2g4s_2 = cores.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
      var element_2 = _iterator__ex2g4s_2.next_20eer_k$();
      if ((element_2.second_1 - element_2.first_1 | 0) < 100) {
        tmp$ret$9 = true;
        break $l$block_6;
      }
    }
    tmp$ret$9 = false;
  }
  if (tmp$ret$9)
    return null;
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(cores, 10));
  var _iterator__ex2g4s_3 = cores.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s_3.next_20eer_k$();
    var t = item.component1_7eebsc_k$();
    var b = item.component2_7eebsb_k$();
    var tmp$ret$11 = seams(PairedStructure_instance, w, h, gray, false, t, b, 20);
    destination.add_utx5q5_k$(tmp$ret$11);
  }
  var groups = destination;
  var tmp_10;
  var tmp0 = drop(groups, 1);
  var tmp$ret$14;
  $l$block_8: {
    // Inline function 'kotlin.collections.any' call
    var tmp_11;
    if (isInterface(tmp0, Collection)) {
      tmp_11 = tmp0.isEmpty_y1axqb_k$();
    } else {
      tmp_11 = false;
    }
    if (tmp_11) {
      tmp$ret$14 = false;
      break $l$block_8;
    }
    var _iterator__ex2g4s_4 = tmp0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
      var element_3 = _iterator__ex2g4s_4.next_20eer_k$();
      if (element_3.isEmpty_y1axqb_k$()) {
        tmp$ret$14 = true;
        break $l$block_8;
      }
    }
    tmp$ret$14 = false;
  }
  if (tmp$ret$14) {
    tmp_10 = true;
  } else {
    var tmp$ret$16;
    $l$block_10: {
      // Inline function 'kotlin.collections.any' call
      var tmp_12;
      if (isInterface(groups, Collection)) {
        tmp_12 = groups.isEmpty_y1axqb_k$();
      } else {
        tmp_12 = false;
      }
      if (tmp_12) {
        tmp$ret$16 = false;
        break $l$block_10;
      }
      var _iterator__ex2g4s_5 = groups.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_5.hasNext_bitz1p_k$()) {
        var element_4 = _iterator__ex2g4s_5.next_20eer_k$();
        if (element_4.get_size_woubt6_k$() > 3) {
          tmp$ret$16 = true;
          break $l$block_10;
        }
      }
      tmp$ret$16 = false;
    }
    tmp_10 = tmp$ret$16;
  }
  if (tmp_10)
    return null;
  if (!panels)
    return bands;
  // Inline function 'kotlin.collections.mutableListOf' call
  var result = ArrayList_init_$Create$();
  var inductionVariable = 0;
  var last_0 = bands.get_size_woubt6_k$() - 1 | 0;
  if (inductionVariable <= last_0)
    do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var row = bands.get_c1px32_k$(i);
      var splits = groups.get_c1px32_k$(i);
      var core = cores.get_c1px32_k$(i);
      var center = (core.first_1 + core.second_1 | 0) / 2.0;
      // Inline function 'kotlin.collections.map' call
      // Inline function 'kotlin.collections.mapTo' call
      var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(splits, 10));
      var _iterator__ex2g4s_6 = splits.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_6.hasNext_bitz1p_k$()) {
        var item_0 = _iterator__ex2g4s_6.next_20eer_k$();
        var tmp$ret$19 = recover$ends(row, center, w, item_0);
        destination_0.add_utx5q5_k$(tmp$ret$19);
      }
      var limits = destination_0;
      // Inline function 'kotlin.collections.map' call
      var this_3 = numberRangeToNumber(0, limits.get_size_woubt6_k$());
      // Inline function 'kotlin.collections.mapTo' call
      var destination_1 = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_3, 10));
      var inductionVariable_0 = this_3.first_1;
      var last_1 = this_3.last_1;
      if (inductionVariable_0 <= last_1)
        do {
          var item_1 = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var j = item_1;
          var tmp$ret$22 = row.copy$default_3bk1ze_k$(j === 0 ? 0 : limits.get_c1px32_k$(j - 1 | 0).first_1, VOID, j === limits.get_size_woubt6_k$() ? w : limits.get_c1px32_k$(j).second_1);
          destination_1.add_utx5q5_k$(tmp$ret$22);
        }
         while (!(item_1 === last_1));
      var pieces = destination_1;
      var tmp_13;
      var tmp$ret$25;
      $l$block_12: {
        // Inline function 'kotlin.collections.any' call
        var tmp_14;
        if (isInterface(pieces, Collection)) {
          tmp_14 = pieces.isEmpty_y1axqb_k$();
        } else {
          tmp_14 = false;
        }
        if (tmp_14) {
          tmp$ret$25 = false;
          break $l$block_12;
        }
        var _iterator__ex2g4s_7 = pieces.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_7.hasNext_bitz1p_k$()) {
          var element_5 = _iterator__ex2g4s_7.next_20eer_k$();
          if (element_5.get_width_j0q4yl_k$() < (w / 8 | 0)) {
            tmp$ret$25 = true;
            break $l$block_12;
          }
        }
        tmp$ret$25 = false;
      }
      if (tmp$ret$25) {
        tmp_13 = true;
      } else {
        var tmp0_0 = zipWithNext(pieces);
        var tmp$ret$27;
        $l$block_14: {
          // Inline function 'kotlin.collections.any' call
          var tmp_15;
          if (isInterface(tmp0_0, Collection)) {
            tmp_15 = tmp0_0.isEmpty_y1axqb_k$();
          } else {
            tmp_15 = false;
          }
          if (tmp_15) {
            tmp$ret$27 = false;
            break $l$block_14;
          }
          var _iterator__ex2g4s_8 = tmp0_0.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_8.hasNext_bitz1p_k$()) {
            var element_6 = _iterator__ex2g4s_8.next_20eer_k$();
            var a = element_6.component1_7eebsc_k$();
            var b_0 = element_6.component2_7eebsb_k$();
            if (a.right_1 < b_0.left_1) {
              tmp$ret$27 = true;
              break $l$block_14;
            }
          }
          tmp$ret$27 = false;
        }
        tmp_13 = tmp$ret$27;
      }
      if (tmp_13)
        return null;
      result.addAll_h3ej1q_k$(rtl ? reversed(pieces) : pieces);
    }
     while (inductionVariable <= last_0);
  return result;
};
protoOf(PairedStructure).artwork_7flt11_k$ = function (w, h, gray, rows) {
  var tmp;
  var tmp_0;
  var tmp_1;
  if (w < 300 || h < 420) {
    tmp_1 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(h);
    var tmp_2 = multiply(this_0, fromInt(10));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(w);
    var tmp$ret$1 = multiply(this_1, fromInt(12));
    tmp_1 = compare(tmp_2, tmp$ret$1) < 0;
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    tmp_0 = rows.get_size_woubt6_k$() < 5;
  }
  if (tmp_0) {
    tmp = true;
  } else {
    var tmp$ret$2;
    $l$block: {
      // Inline function 'kotlin.collections.count' call
      var tmp_3;
      if (isInterface(rows, Collection)) {
        tmp_3 = rows.isEmpty_y1axqb_k$();
      } else {
        tmp_3 = false;
      }
      if (tmp_3) {
        tmp$ret$2 = 0;
        break $l$block;
      }
      var count = 0;
      var _iterator__ex2g4s = rows.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        if (imul_0(element.get_height_e7t92o_k$(), 100) < imul_0(h, 12)) {
          count = count + 1 | 0;
          checkCountOverflow(count);
        }
      }
      tmp$ret$2 = count;
    }
    tmp = tmp$ret$2 < 4;
  }
  if (tmp)
    return false;
  if (artwork$fraction(w, gray, h / 10 | 0, imul_0(h, 3) / 10 | 0) < 0.2 || artwork$fraction(w, gray, imul_0(h, 3) / 10 | 0, imul_0(h, 9) / 10 | 0) > 0.12)
    return false;
  return artwork$maxRail(h, w, gray, true, 3, 15) >= 0.82 && artwork$maxRail(h, w, gray, true, 85, 97) >= 0.82 && artwork$maxRail(h, w, gray, false, 2, 15) >= 0.82 && artwork$maxRail(h, w, gray, false, 85, 98) >= 0.82 && artwork$maxRail(h, w, gray, true, 35, 85) < 0.55 && artwork$maxRail(h, w, gray, false, 16, 84) < 0.55 && seams(this, w, h, gray, true, 0, w, 15).isEmpty_y1axqb_k$();
};
var PairedStructure_instance;
function PairedStructure_getInstance() {
  return PairedStructure_instance;
}
function Evidence(paired, pale, before, after) {
  this.paired_1 = paired;
  this.pale_1 = pale;
  this.before_1 = before;
  this.after_1 = after;
}
protoOf(Evidence).toString = function () {
  return 'Evidence(paired=' + this.paired_1 + ', pale=' + this.pale_1 + ', before=' + this.before_1 + ', after=' + this.after_1 + ')';
};
protoOf(Evidence).hashCode = function () {
  var result = getBooleanHashCode(this.paired_1);
  result = imul_0(result, 31) + getNumberHashCode(this.pale_1) | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.before_1) | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.after_1) | 0;
  return result;
};
protoOf(Evidence).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Evidence))
    return false;
  if (!(this.paired_1 === other.paired_1))
    return false;
  if (!equals(this.pale_1, other.pale_1))
    return false;
  if (!equals(this.before_1, other.before_1))
    return false;
  if (!equals(this.after_1, other.after_1))
    return false;
  return true;
};
function Join(i, j, weakness, pale) {
  this.i_1 = i;
  this.j_1 = j;
  this.weakness_1 = weakness;
  this.pale_1 = pale;
}
protoOf(Join).toString = function () {
  return 'Join(i=' + this.i_1 + ', j=' + this.j_1 + ', weakness=' + this.weakness_1 + ', pale=' + this.pale_1 + ')';
};
protoOf(Join).hashCode = function () {
  var result = this.i_1;
  result = imul_0(result, 31) + this.j_1 | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.weakness_1) | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.pale_1) | 0;
  return result;
};
protoOf(Join).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Join))
    return false;
  if (!(this.i_1 === other.i_1))
    return false;
  if (!(this.j_1 === other.j_1))
    return false;
  if (!equals(this.weakness_1, other.weakness_1))
    return false;
  if (!equals(this.pale_1, other.pale_1))
    return false;
  return true;
};
function Cut(vertical, at, score, gap) {
  this.vertical_1 = vertical;
  this.at_1 = at;
  this.score_1 = score;
  this.gap_1 = gap;
}
protoOf(Cut).toString = function () {
  return 'Cut(vertical=' + this.vertical_1 + ', at=' + this.at_1 + ', score=' + this.score_1 + ', gap=' + this.gap_1 + ')';
};
protoOf(Cut).hashCode = function () {
  var result = getBooleanHashCode(this.vertical_1);
  result = imul_0(result, 31) + this.at_1 | 0;
  result = imul_0(result, 31) + getNumberHashCode(this.score_1) | 0;
  result = imul_0(result, 31) + this.gap_1 | 0;
  return result;
};
protoOf(Cut).equals = function (other) {
  if (this === other)
    return true;
  if (!(other instanceof Cut))
    return false;
  if (!(this.vertical_1 === other.vertical_1))
    return false;
  if (!(this.at_1 === other.at_1))
    return false;
  if (!equals(this.score_1, other.score_1))
    return false;
  if (!(this.gap_1 === other.gap_1))
    return false;
  return true;
};
function ink($this, gray, w, x, y) {
  return gray[imul_0(y, w) + x | 0] & 255;
}
function fraction($this, w, gray, p) {
  var dark = new Long(0, 0);
  var inductionVariable = p.top_1;
  var last = p.bottom_1;
  if (inductionVariable < last)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = p.left_1;
      var last_0 = p.right_1;
      if (inductionVariable_0 < last_0)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if (ink($this, gray, w, x, y) < 140) {
            var _unary__edvuaz = dark;
            dark = add(_unary__edvuaz, get_ONE());
          }
        }
         while (inductionVariable_0 < last_0);
    }
     while (inductionVariable < last);
  var tmp = toNumber(dark);
  var tmp0 = fromInt(p.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other = p.get_height_e7t92o_k$();
  var tmp$ret$0 = multiply(tmp0, fromInt(other));
  return tmp / toNumber(tmp$ret$0);
}
function evidence($this, w, h, gray, vertical, at, lo, hi) {
  var axis = vertical ? w : h;
  var radius = coerceIn_0(imul_0(axis, 4) / 100 | 0, 8, 24);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = at - radius | 0;
  var l = Math.max(0, b);
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = (at + radius | 0) + 1 | 0;
  var r = Math.min(axis, b_0);
  var t = lo + (imul_0(hi - lo | 0, 8) / 100 | 0) | 0;
  var b_1 = hi - (imul_0(hi - lo | 0, 8) / 100 | 0) | 0;
  if (b_1 <= t || !(l <= at ? at < r : false))
    return new Evidence(true, 0.0, 1.0, 1.0);
  var dark = new Float64Array(r - l | 0);
  var pale = new Float64Array(r - l | 0);
  var inductionVariable = l;
  if (inductionVariable < r)
    do {
      var c = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var d = 0;
      var p = 0;
      var inductionVariable_0 = t;
      if (inductionVariable_0 < b_1)
        do {
          var q = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var v = vertical ? ink($this, gray, w, c, q) : ink($this, gray, w, q, c);
          if (v < 140) {
            d = d + 1 | 0;
          }
          if (v >= 235) {
            p = p + 1 | 0;
          }
        }
         while (inductionVariable_0 < b_1);
      dark[c - l | 0] = d / (b_1 - t | 0);
      pale[c - l | 0] = p / (b_1 - t | 0);
    }
     while (inductionVariable < r);
  var k = at - l | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = imul_0(axis, 4) / 100 | 0;
  var maxGap = Math.max(8, b_2);
  var paired = false;
  var inductionVariable_1 = 0;
  if (inductionVariable_1 < k)
    do {
      var i = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      if (dark[i] >= 0.5) {
        var inductionVariable_2 = k + 1 | 0;
        var last = dark.length;
        if (inductionVariable_2 < last)
          do {
            var j = inductionVariable_2;
            inductionVariable_2 = inductionVariable_2 + 1 | 0;
            if (dark[j] >= 0.5 && (j - i | 0) <= maxGap)
              paired = true;
          }
           while (inductionVariable_2 < last);
      }
    }
     while (inductionVariable_1 < k);
  var tmp = paired;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_3 = k - 2 | 0;
  var tmp_0 = Math.max(0, b_3);
  var tmp0 = get_lastIndex(dark);
  // Inline function 'kotlin.comparisons.minOf' call
  var b_4 = k + 2 | 0;
  var tmp$ret$4 = Math.min(tmp0, b_4);
  // Inline function 'kotlin.collections.maxOf' call
  var iterator = numberRangeToNumber(tmp_0, tmp$ret$4).iterator_jk1svi_k$();
  if (!iterator.hasNext_bitz1p_k$())
    throw NoSuchElementException_init_$Create$();
  var maxValue = pale[iterator.next_20eer_k$()];
  while (iterator.hasNext_bitz1p_k$()) {
    var v_0 = pale[iterator.next_20eer_k$()];
    // Inline function 'kotlin.comparisons.maxOf' call
    var a = maxValue;
    maxValue = Math.max(a, v_0);
  }
  var tmp_1 = maxValue;
  var tmp0_0 = until(0, k);
  var tmp$ret$9;
  $l$block: {
    // Inline function 'kotlin.collections.maxOfOrNull' call
    var iterator_0 = tmp0_0.iterator_jk1svi_k$();
    if (!iterator_0.hasNext_bitz1p_k$()) {
      tmp$ret$9 = null;
      break $l$block;
    }
    var maxValue_0 = dark[iterator_0.next_20eer_k$()];
    while (iterator_0.hasNext_bitz1p_k$()) {
      var v_1 = dark[iterator_0.next_20eer_k$()];
      // Inline function 'kotlin.comparisons.maxOf' call
      var a_0 = maxValue_0;
      maxValue_0 = Math.max(a_0, v_1);
    }
    tmp$ret$9 = maxValue_0;
  }
  var tmp0_elvis_lhs = tmp$ret$9;
  var tmp_2 = tmp0_elvis_lhs == null ? 0.0 : tmp0_elvis_lhs;
  var tmp0_1 = until(k + 1 | 0, dark.length);
  var tmp$ret$13;
  $l$block_0: {
    // Inline function 'kotlin.collections.maxOfOrNull' call
    var iterator_1 = tmp0_1.iterator_jk1svi_k$();
    if (!iterator_1.hasNext_bitz1p_k$()) {
      tmp$ret$13 = null;
      break $l$block_0;
    }
    var maxValue_1 = dark[iterator_1.next_20eer_k$()];
    while (iterator_1.hasNext_bitz1p_k$()) {
      var v_2 = dark[iterator_1.next_20eer_k$()];
      // Inline function 'kotlin.comparisons.maxOf' call
      var a_1 = maxValue_1;
      maxValue_1 = Math.max(a_1, v_2);
    }
    tmp$ret$13 = maxValue_1;
  }
  var tmp1_elvis_lhs = tmp$ret$13;
  return new Evidence(tmp, tmp_1, tmp_2, tmp1_elvis_lhs == null ? 0.0 : tmp1_elvis_lhs);
}
function recoverInner($this, w, h, gray, source, rtl, trace) {
  // Inline function 'kotlin.collections.mutableListOf' call
  var out = ArrayList_init_$Create$();
  var iterator = source.iterator_jk1svi_k$();
  var index = 0;
  $l$loop_5: while (iterator.hasNext_bitz1p_k$()) {
    var index_0 = index;
    index = index + 1 | 0;
    var p = iterator.next_20eer_k$();
    if (imul_0(p.get_width_j0q4yl_k$(), 100) < imul_0(w, 32) || imul_0(p.get_height_e7t92o_k$(), 100) < imul_0(h, 25) || ((out.get_size_woubt6_k$() + source.get_size_woubt6_k$() | 0) - index_0 | 0) >= 32) {
      out.add_utx5q5_k$(p);
      continue $l$loop_5;
    }
    var best = null;
    var _iterator__ex2g4s = listOf_0([false, true]).iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var vertical = _iterator__ex2g4s.next_20eer_k$();
      var extent = vertical ? p.get_width_j0q4yl_k$() : p.get_height_e7t92o_k$();
      var span = vertical ? p.get_height_e7t92o_k$() : p.get_width_j0q4yl_k$();
      var t = imul_0(span, 6) / 100 | 0;
      var b = span - t | 0;
      var dark = new Float64Array(extent);
      var pale = new Float64Array(extent);
      var total = longArray(extent + 1 | 0);
      var inductionVariable = 0;
      if (inductionVariable < extent)
        do {
          var c = inductionVariable;
          inductionVariable = inductionVariable + 1 | 0;
          var d = 0;
          var light = 0;
          var all = 0;
          var inductionVariable_0 = 0;
          if (inductionVariable_0 < span)
            do {
              var q = inductionVariable_0;
              inductionVariable_0 = inductionVariable_0 + 1 | 0;
              var v = vertical ? ink($this, gray, w, p.left_1 + c | 0, p.top_1 + q | 0) : ink($this, gray, w, p.left_1 + q | 0, p.top_1 + c | 0);
              if (v < 140) {
                all = all + 1 | 0;
                if (t <= q ? q < b : false) {
                  d = d + 1 | 0;
                }
              }
              if ((t <= q ? q < b : false) && v >= 235) {
                light = light + 1 | 0;
              }
            }
             while (inductionVariable_0 < span);
          dark[c] = d / (b - t | 0);
          pale[c] = light / (b - t | 0);
          var tmp = c + 1 | 0;
          var tmp0 = total[c];
          // Inline function 'kotlin.Long.plus' call
          var other = all;
          total[tmp] = add(tmp0, fromInt(other));
        }
         while (inductionVariable < extent);
      var tmp0_0 = extent / 4 | 0;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_0 = imul_0(vertical ? w : h, 15) / 100 | 0;
      var minimum = Math.max(tmp0_0, b_0);
      var inductionVariable_1 = minimum;
      var last = extent - minimum | 0;
      if (inductionVariable_1 < last)
        $l$loop_0: do {
          var i = inductionVariable_1;
          inductionVariable_1 = inductionVariable_1 + 1 | 0;
          if (dark[i] < 0.83)
            continue $l$loop_0;
          var inductionVariable_2 = i + 5 | 0;
          var tmp0_1 = extent - minimum | 0;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_1 = imul_0(extent, 4) / 100 | 0;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_2 = i + Math.max(9, b_1) | 0;
          var last_0 = Math.min(tmp0_1, b_2);
          if (inductionVariable_2 < last_0)
            $l$loop_4: do {
              var j = inductionVariable_2;
              inductionVariable_2 = inductionVariable_2 + 1 | 0;
              if (j >= extent || dark[j] < 0.83)
                continue $l$loop_4;
              var middle = (i + j | 0) / 2 | 0;
              var tmp0_2 = numberRangeToNumber(middle - 1 | 0, middle + 1 | 0);
              var tmp$ret$5;
              $l$block_0: {
                // Inline function 'kotlin.collections.any' call
                var tmp_0;
                if (isInterface(tmp0_2, Collection)) {
                  tmp_0 = tmp0_2.isEmpty_y1axqb_k$();
                } else {
                  tmp_0 = false;
                }
                if (tmp_0) {
                  tmp$ret$5 = false;
                  break $l$block_0;
                }
                var inductionVariable_3 = tmp0_2.first_1;
                var last_1 = tmp0_2.last_1;
                if (inductionVariable_3 <= last_1)
                  do {
                    var element = inductionVariable_3;
                    inductionVariable_3 = inductionVariable_3 + 1 | 0;
                    if (pale[element] < 0.96) {
                      tmp$ret$5 = true;
                      break $l$block_0;
                    }
                  }
                   while (!(element === last_1));
                tmp$ret$5 = false;
              }
              if (tmp$ret$5)
                continue $l$loop_4;
              var tmp0_3 = dark[i];
              // Inline function 'kotlin.comparisons.minOf' call
              var b_3 = dark[j];
              var score = Math.min(tmp0_3, b_3);
              if (score < 0.9 && (j - i | 0) < 8)
                continue $l$loop_4;
              var tmp_1;
              var tmp_2 = toNumber(total[i]);
              // Inline function 'kotlin.Long.times' call
              var this_0 = fromInt(i);
              var tmp$ret$8 = multiply(this_0, fromInt(span));
              if (tmp_2 / toNumber(tmp$ret$8) < 0.08) {
                tmp_1 = true;
              } else {
                var tmp_3 = toNumber(subtract(total[extent], total[j + 1 | 0]));
                // Inline function 'kotlin.Long.times' call
                var this_1 = fromInt((extent - j | 0) - 1 | 0);
                var tmp$ret$9 = multiply(this_1, fromInt(span));
                tmp_1 = tmp_3 / toNumber(tmp$ret$9) < 0.08;
              }
              if (tmp_1)
                continue $l$loop_4;
              var old = best;
              if (old == null || score > old.score_1 || (score === old.score_1 && ((j - i | 0) > old.gap_1 || ((j - i | 0) === old.gap_1 && (vertical && !old.vertical_1 || (vertical === old.vertical_1 && middle > old.at_1))))))
                best = new Cut(vertical, middle, score, j - i | 0);
            }
             while (inductionVariable_2 < last_0);
        }
         while (inductionVariable_1 < last);
    }
    var cut = best;
    if (cut == null) {
      out.add_utx5q5_k$(p);
      continue $l$loop_5;
    }
    if (cut.vertical_1) {
      var x = p.left_1 + cut.at_1 | 0;
      var a = p.copy$default_3bk1ze_k$(VOID, VOID, x);
      var b_4 = p.copy$default_3bk1ze_k$(x);
      out.addAll_h3ej1q_k$(rtl ? listOf_0([b_4, a]) : listOf_0([a, b_4]));
    } else {
      var y = p.top_1 + cut.at_1 | 0;
      out.add_utx5q5_k$(p.copy$default_3bk1ze_k$(VOID, VOID, VOID, y));
      out.add_utx5q5_k$(p.copy$default_3bk1ze_k$(VOID, y));
    }
    if (trace == null)
      null;
    else
      trace(new PanelDebugEvent('inner-gutter-review', p, 'split', 'paired dark rails around a pale corridor; substantial artwork on both sides'));
  }
  return out;
}
function sam$kotlin_Comparator$0_12(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_12).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_12).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_12).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_12).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_12).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function PanelFragmentSecondLook$review$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.weakness_1;
  var tmp$ret$1 = b.weakness_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelFragmentSecondLook$review$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = b.pale_1;
      var tmp$ret$1 = a.pale_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelFragmentSecondLook$review$lambda_1($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.i_1;
      var tmp$ret$1 = b.i_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelFragmentSecondLook$review$lambda_2($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.j_1;
      var tmp$ret$1 = b.j_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelFragmentSecondLook$review$lambda_3(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.left_1;
  var tmp$ret$1 = b.left_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelFragmentSecondLook() {
}
protoOf(PanelFragmentSecondLook).review_sr0ck7_k$ = function (w, h, gray, source, rtl, trace) {
  var tmp;
  var tmp_0;
  var tmp_1;
  var tmp_2;
  var tmp_3;
  var tmp_4;
  if (w < 160 || h < 200) {
    tmp_4 = true;
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(w);
    var tmp$ret$0 = multiply(this_0, fromInt(h));
    tmp_4 = compare(tmp$ret$0, new Long(1048576, 0)) > 0;
  }
  if (tmp_4) {
    tmp_3 = true;
  } else {
    tmp_3 = !(gray.length === imul_0(w, h));
  }
  if (tmp_3) {
    tmp_2 = true;
  } else {
    var containsArg = source.get_size_woubt6_k$();
    tmp_2 = !(2 <= containsArg ? containsArg <= 32 : false);
  }
  if (tmp_2) {
    tmp_1 = true;
  } else {
    var tmp$ret$1;
    $l$block_0: {
      // Inline function 'kotlin.collections.any' call
      var tmp_5;
      if (isInterface(source, Collection)) {
        tmp_5 = source.isEmpty_y1axqb_k$();
      } else {
        tmp_5 = false;
      }
      if (tmp_5) {
        tmp$ret$1 = false;
        break $l$block_0;
      }
      var _iterator__ex2g4s = source.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        if (element.left_1 < 0 || element.top_1 < 0 || element.right_1 > w || element.bottom_1 > h || element.get_width_j0q4yl_k$() <= 0 || element.get_height_e7t92o_k$() <= 0) {
          tmp$ret$1 = true;
          break $l$block_0;
        }
      }
      tmp$ret$1 = false;
    }
    tmp_1 = tmp$ret$1;
  }
  if (tmp_1) {
    tmp_0 = true;
  } else {
    // Inline function 'kotlin.collections.sumOf' call
    var sum = new Long(0, 0);
    var _iterator__ex2g4s_0 = source.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
      var tmp_6 = sum;
      var tmp0 = fromInt(element_0.get_width_j0q4yl_k$());
      // Inline function 'kotlin.Long.times' call
      var other = element_0.get_height_e7t92o_k$();
      var tmp$ret$4 = multiply(tmp0, fromInt(other));
      sum = add(tmp_6, tmp$ret$4);
    }
    var tmp_7 = sum;
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(w);
    var tmp$ret$6 = multiply(this_1, fromInt(h));
    tmp_0 = !equalsLong(tmp_7, tmp$ret$6);
  }
  if (tmp_0) {
    tmp = true;
  } else {
    var tmp0_0 = get_indices(source);
    var tmp$ret$7;
    $l$block_4: {
      // Inline function 'kotlin.collections.any' call
      var tmp_8;
      if (isInterface(tmp0_0, Collection)) {
        tmp_8 = tmp0_0.isEmpty_y1axqb_k$();
      } else {
        tmp_8 = false;
      }
      if (tmp_8) {
        tmp$ret$7 = false;
        break $l$block_4;
      }
      var inductionVariable = tmp0_0.first_1;
      var last_0 = tmp0_0.last_1;
      if (inductionVariable <= last_0)
        do {
          var element_1 = inductionVariable;
          inductionVariable = inductionVariable + 1 | 0;
          var i = element_1;
          var tmp0_1 = until(i + 1 | 0, source.get_size_woubt6_k$());
          var tmp$ret$8;
          $l$block_3: {
            // Inline function 'kotlin.collections.any' call
            var tmp_9;
            if (isInterface(tmp0_1, Collection)) {
              tmp_9 = tmp0_1.isEmpty_y1axqb_k$();
            } else {
              tmp_9 = false;
            }
            if (tmp_9) {
              tmp$ret$8 = false;
              break $l$block_3;
            }
            var inductionVariable_0 = tmp0_1.first_1;
            var last_1 = tmp0_1.last_1;
            if (inductionVariable_0 <= last_1)
              do {
                var element_2 = inductionVariable_0;
                inductionVariable_0 = inductionVariable_0 + 1 | 0;
                var j = element_2;
                var a = source.get_c1px32_k$(i);
                var b = source.get_c1px32_k$(j);
                var tmp_10;
                var tmp0_2 = a.right_1;
                // Inline function 'kotlin.comparisons.minOf' call
                var b_0 = b.right_1;
                var tmp_11 = Math.min(tmp0_2, b_0);
                var tmp0_3 = a.left_1;
                // Inline function 'kotlin.comparisons.maxOf' call
                var b_1 = b.left_1;
                if (tmp_11 > Math.max(tmp0_3, b_1)) {
                  var tmp0_4 = a.bottom_1;
                  // Inline function 'kotlin.comparisons.minOf' call
                  var b_2 = b.bottom_1;
                  var tmp_12 = Math.min(tmp0_4, b_2);
                  var tmp0_5 = a.top_1;
                  // Inline function 'kotlin.comparisons.maxOf' call
                  var b_3 = b.top_1;
                  tmp_10 = tmp_12 > Math.max(tmp0_5, b_3);
                } else {
                  tmp_10 = false;
                }
                if (tmp_10) {
                  tmp$ret$8 = true;
                  break $l$block_3;
                }
              }
               while (!(element_2 === last_1));
            tmp$ret$8 = false;
          }
          if (tmp$ret$8) {
            tmp$ret$7 = true;
            break $l$block_4;
          }
        }
         while (!(element_1 === last_0));
      tmp$ret$7 = false;
    }
    tmp = tmp$ret$7;
  }
  if (tmp)
    return source;
  var out = toMutableList(source);
  // Inline function 'kotlin.collections.mutableSetOf' call
  var chained = LinkedHashSet_init_$Create$();
  var changed = false;
  // Inline function 'kotlin.repeat' call
  var inductionVariable_1 = 0;
  if (inductionVariable_1 < 12)
    do {
      var index = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      $l$block_5: {
        // Inline function 'kotlin.collections.mutableListOf' call
        var joins = ArrayList_init_$Create$();
        var iterator = out.iterator_jk1svi_k$();
        var index_0 = 0;
        $l$loop: while (iterator.hasNext_bitz1p_k$()) {
          var i_0 = index_0;
          index_0 = index_0 + 1 | 0;
          var p = iterator.next_20eer_k$();
          var chain = chained.contains_aljjnj_k$(p);
          if (imul_0(p.get_width_j0q4yl_k$(), 100) > imul_0(w, chain ? 30 : 20) || imul_0(p.get_width_j0q4yl_k$(), 100) > imul_0(p.get_height_e7t92o_k$(), chain ? 70 : 45))
            continue $l$loop;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_4 = i_0 - 1 | 0;
          var inductionVariable_2 = Math.max(0, b_4);
          var tmp0_6 = get_lastIndex_2(out);
          // Inline function 'kotlin.comparisons.minOf' call
          var b_5 = i_0 + 1 | 0;
          var last_2 = Math.min(tmp0_6, b_5);
          if (inductionVariable_2 <= last_2)
            $l$loop_2: do {
              var j_0 = inductionVariable_2;
              inductionVariable_2 = inductionVariable_2 + 1 | 0;
              if (j_0 === i_0)
                continue $l$loop_2;
              var q = out.get_c1px32_k$(j_0);
              if (!(q.top_1 === p.top_1) || !(q.bottom_1 === p.bottom_1))
                continue $l$loop_2;
              var tmp_13;
              if (q.right_1 === p.left_1) {
                tmp_13 = p.left_1;
              } else if (q.left_1 === p.right_1) {
                tmp_13 = p.right_1;
              } else {
                continue $l$loop_2;
              }
              var at = tmp_13;
              var e = evidence(PanelFragmentSecondLook_instance, w, h, gray, true, at, p.top_1, p.bottom_1);
              if (!e.paired_1 && e.pale_1 >= 0.8) {
                var tmp0_7 = e.before_1;
                // Inline function 'kotlin.comparisons.minOf' call
                var b_6 = e.after_1;
                var tmp$ret$19 = Math.min(tmp0_7, b_6);
                joins.add_utx5q5_k$(new Join(i_0, j_0, tmp$ret$19, e.pale_1));
              }
            }
             while (!(j_0 === last_2));
        }
        // Inline function 'kotlin.comparisons.compareBy' call
        var tmp_14 = PanelFragmentSecondLook$review$lambda;
        // Inline function 'kotlin.comparisons.thenByDescending' call
        var this_2 = new sam$kotlin_Comparator$0_12(tmp_14);
        var tmp_15 = PanelFragmentSecondLook$review$lambda_0(this_2);
        // Inline function 'kotlin.comparisons.thenBy' call
        var this_3 = new sam$kotlin_Comparator$0_12(tmp_15);
        var tmp_16 = PanelFragmentSecondLook$review$lambda_1(this_3);
        // Inline function 'kotlin.comparisons.thenBy' call
        var this_4 = new sam$kotlin_Comparator$0_12(tmp_16);
        var tmp_17 = PanelFragmentSecondLook$review$lambda_2(this_4);
        var tmp$ret$23 = new sam$kotlin_Comparator$0_12(tmp_17);
        var join = minWithOrNull(joins, tmp$ret$23);
        if (!(join == null)) {
          var p_0 = out.get_c1px32_k$(join.i_1);
          var q_0 = out.get_c1px32_k$(join.j_1);
          var tmp0_8 = p_0.left_1;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_7 = q_0.left_1;
          var tmp_18 = Math.min(tmp0_8, b_7);
          var tmp0_9 = p_0.right_1;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_8 = q_0.right_1;
          var tmp$ret$25 = Math.max(tmp0_9, b_8);
          var merged = new PageRegion(tmp_18, p_0.top_1, tmp$ret$25, p_0.bottom_1);
          var tmp0_10 = join.i_1;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_9 = join.j_1;
          var tmp$ret$26 = Math.min(tmp0_10, b_9);
          out.set_82063s_k$(tmp$ret$26, merged);
          var tmp0_11 = join.i_1;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_10 = join.j_1;
          var tmp$ret$27 = Math.max(tmp0_11, b_10);
          out.removeAt_6niowx_k$(tmp$ret$27);
          chained.add_utx5q5_k$(merged);
          changed = true;
          if (trace == null)
            null;
          else
            trace(new PanelDebugEvent('fragment-review', merged, 'merge', 'weak seam beside an implausibly narrow aligned fragment'));
          break $l$block_5;
        }
        var absorbed = false;
        var iterator_0 = out.iterator_jk1svi_k$();
        var index_1 = 0;
        $l$loop_6: while (iterator_0.hasNext_bitz1p_k$()) {
          var i_1 = index_1;
          index_1 = index_1 + 1 | 0;
          var p_1 = iterator_0.next_20eer_k$();
          if (imul_0(p_1.get_height_e7t92o_k$(), 100) > imul_0(h, 5) || imul_0(p_1.get_height_e7t92o_k$(), 100) > imul_0(p_1.get_width_j0q4yl_k$(), 22))
            continue $l$loop_6;
          // Inline function 'kotlin.collections.filter' call
          var tmp0_12 = get_indices(out);
          // Inline function 'kotlin.collections.filterTo' call
          var destination = ArrayList_init_$Create$();
          var inductionVariable_3 = tmp0_12.first_1;
          var last_3 = tmp0_12.last_1;
          if (inductionVariable_3 <= last_3)
            do {
              var element_3 = inductionVariable_3;
              inductionVariable_3 = inductionVariable_3 + 1 | 0;
              var j_1 = element_3;
              var q_1 = out.get_c1px32_k$(j_1);
              if (q_1.top_1 === p_1.bottom_1 && q_1.left_1 >= p_1.left_1 && q_1.right_1 <= p_1.right_1) {
                destination.add_utx5q5_k$(element_3);
              }
            }
             while (!(element_3 === last_3));
          var ids = destination;
          var tmp_19;
          var containsArg_0 = ids.get_size_woubt6_k$();
          if (!(1 <= containsArg_0 ? containsArg_0 <= 3 : false)) {
            tmp_19 = true;
          } else {
            tmp_19 = !equals(ids, toList(numberRangeToNumber(i_1 + 1 | 0, i_1 + ids.get_size_woubt6_k$() | 0)));
          }
          if (tmp_19)
            continue $l$loop_6;
          // Inline function 'kotlin.collections.map' call
          // Inline function 'kotlin.collections.mapTo' call
          var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(ids, 10));
          var _iterator__ex2g4s_1 = ids.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
            var item = _iterator__ex2g4s_1.next_20eer_k$();
            var tmp$ret$32 = out.get_c1px32_k$(item);
            destination_0.add_utx5q5_k$(tmp$ret$32);
          }
          // Inline function 'kotlin.collections.sortedBy' call
          // Inline function 'kotlin.comparisons.compareBy' call
          var tmp_20 = PanelFragmentSecondLook$review$lambda_3;
          var tmp$ret$35 = new sam$kotlin_Comparator$0_12(tmp_20);
          var qs = sortedWith(destination_0, tmp$ret$35);
          var tmp_21;
          var tmp_22;
          if (!(first(qs).left_1 === p_1.left_1) || !(last(qs).right_1 === p_1.right_1)) {
            tmp_22 = true;
          } else {
            var tmp0_13 = zipWithNext(qs);
            var tmp$ret$37;
            $l$block_7: {
              // Inline function 'kotlin.collections.any' call
              var tmp_23;
              if (isInterface(tmp0_13, Collection)) {
                tmp_23 = tmp0_13.isEmpty_y1axqb_k$();
              } else {
                tmp_23 = false;
              }
              if (tmp_23) {
                tmp$ret$37 = false;
                break $l$block_7;
              }
              var _iterator__ex2g4s_2 = tmp0_13.iterator_jk1svi_k$();
              while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
                var element_4 = _iterator__ex2g4s_2.next_20eer_k$();
                var a_0 = element_4.component1_7eebsc_k$();
                var b_11 = element_4.component2_7eebsb_k$();
                if (!(a_0.right_1 === b_11.left_1)) {
                  tmp$ret$37 = true;
                  break $l$block_7;
                }
              }
              tmp$ret$37 = false;
            }
            tmp_22 = tmp$ret$37;
          }
          if (tmp_22) {
            tmp_21 = true;
          } else {
            var tmp$ret$39;
            $l$block_9: {
              // Inline function 'kotlin.collections.any' call
              var tmp_24;
              if (isInterface(qs, Collection)) {
                tmp_24 = qs.isEmpty_y1axqb_k$();
              } else {
                tmp_24 = false;
              }
              if (tmp_24) {
                tmp$ret$39 = false;
                break $l$block_9;
              }
              var _iterator__ex2g4s_3 = qs.iterator_jk1svi_k$();
              while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
                var element_5 = _iterator__ex2g4s_3.next_20eer_k$();
                if (element_5.get_height_e7t92o_k$() < imul_0(p_1.get_height_e7t92o_k$(), 3)) {
                  tmp$ret$39 = true;
                  break $l$block_9;
                }
              }
              tmp$ret$39 = false;
            }
            tmp_21 = tmp$ret$39;
          }
          if (tmp_21)
            continue $l$loop_6;
          var sparseTop = p_1.top_1 === 0 && qs.get_size_woubt6_k$() > 1 && fraction(PanelFragmentSecondLook_instance, w, gray, p_1) < 0.04;
          // Inline function 'kotlin.collections.map' call
          // Inline function 'kotlin.collections.mapTo' call
          var destination_1 = ArrayList_init_$Create$_0(collectionSizeOrDefault(qs, 10));
          var _iterator__ex2g4s_4 = qs.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
            var item_0 = _iterator__ex2g4s_4.next_20eer_k$();
            var tmp$ret$41 = evidence(PanelFragmentSecondLook_instance, w, h, gray, false, p_1.bottom_1, item_0.left_1, item_0.right_1);
            destination_1.add_utx5q5_k$(tmp$ret$41);
          }
          var es = destination_1;
          var tmp_25;
          var tmp$ret$44;
          $l$block_11: {
            // Inline function 'kotlin.collections.any' call
            var tmp_26;
            if (isInterface(es, Collection)) {
              tmp_26 = es.isEmpty_y1axqb_k$();
            } else {
              tmp_26 = false;
            }
            if (tmp_26) {
              tmp$ret$44 = false;
              break $l$block_11;
            }
            var _iterator__ex2g4s_5 = es.iterator_jk1svi_k$();
            while (_iterator__ex2g4s_5.hasNext_bitz1p_k$()) {
              var element_6 = _iterator__ex2g4s_5.next_20eer_k$();
              if (element_6.pale_1 < 0.8) {
                tmp$ret$44 = true;
                break $l$block_11;
              }
            }
            tmp$ret$44 = false;
          }
          if (tmp$ret$44) {
            tmp_25 = true;
          } else {
            var tmp_27;
            var tmp$ret$46;
            $l$block_13: {
              // Inline function 'kotlin.collections.any' call
              var tmp_28;
              if (isInterface(es, Collection)) {
                tmp_28 = es.isEmpty_y1axqb_k$();
              } else {
                tmp_28 = false;
              }
              if (tmp_28) {
                tmp$ret$46 = false;
                break $l$block_13;
              }
              var _iterator__ex2g4s_6 = es.iterator_jk1svi_k$();
              while (_iterator__ex2g4s_6.hasNext_bitz1p_k$()) {
                var element_7 = _iterator__ex2g4s_6.next_20eer_k$();
                if (element_7.paired_1) {
                  tmp$ret$46 = true;
                  break $l$block_13;
                }
              }
              tmp$ret$46 = false;
            }
            if (tmp$ret$46) {
              tmp_27 = !sparseTop;
            } else {
              tmp_27 = false;
            }
            tmp_25 = tmp_27;
          }
          if (tmp_25)
            continue $l$loop_6;
          var _iterator__ex2g4s_7 = ids.iterator_jk1svi_k$();
          while (_iterator__ex2g4s_7.hasNext_bitz1p_k$()) {
            var j_2 = _iterator__ex2g4s_7.next_20eer_k$();
            out.set_82063s_k$(j_2, out.get_c1px32_k$(j_2).copy$default_3bk1ze_k$(VOID, p_1.top_1));
          }
          out.removeAt_6niowx_k$(i_1);
          changed = true;
          absorbed = true;
          if (trace == null)
            null;
          else
            trace(new PanelDebugEvent('fragment-review', p_1, 'absorb', 'shallow strip attached to exactly tiled illustrated neighbors'));
          break $l$loop_6;
        }
        if (!absorbed)
          return changed ? out : recoverInner(PanelFragmentSecondLook_instance, w, h, gray, out, rtl, trace);
      }
    }
     while (inductionVariable_1 < 12);
  return out;
};
var PanelFragmentSecondLook_instance;
function PanelFragmentSecondLook_getInstance() {
  return PanelFragmentSecondLook_instance;
}
function union($this, a, b) {
  var tmp0 = a.left_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = b.left_1;
  var tmp = Math.min(tmp0, b_0);
  var tmp0_0 = a.top_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_1 = b.top_1;
  var tmp_0 = Math.min(tmp0_0, b_1);
  var tmp0_1 = a.right_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = b.right_1;
  var tmp_1 = Math.max(tmp0_1, b_2);
  var tmp0_2 = a.bottom_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_3 = b.bottom_1;
  var tmp$ret$3 = Math.max(tmp0_2, b_3);
  return new PageRegion(tmp, tmp_0, tmp_1, tmp$ret$3);
}
function compatible($this, a, b, sourceWidth, sourceHeight) {
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(sourceWidth, 3) / 100 | 0;
  var xTol = Math.max(2, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = imul_0(sourceHeight, 3) / 100 | 0;
  var yTol = Math.max(2, b_1);
  var horizontal = abs_0(a.top_1 - b.top_1 | 0) <= yTol && abs_0(a.bottom_1 - b.bottom_1 | 0) <= yTol && (abs_0(a.right_1 - b.left_1 | 0) <= xTol || abs_0(b.right_1 - a.left_1 | 0) <= xTol);
  var vertical = abs_0(a.left_1 - b.left_1 | 0) <= xTol && abs_0(a.right_1 - b.right_1 | 0) <= xTol && (abs_0(a.bottom_1 - b.top_1 | 0) <= yTol || abs_0(b.bottom_1 - a.top_1 | 0) <= yTol);
  return horizontal || vertical;
}
function isSpanningPanel($this, p, regions, sourceWidth, sourceHeight) {
  var tmp;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(p.get_width_j0q4yl_k$());
  var tmp_0 = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(sourceWidth);
  var tmp$ret$1 = multiply(this_1, fromInt(16));
  if (compare(tmp_0, tmp$ret$1) < 0) {
    tmp = true;
  } else {
    var tmp_1 = fromInt(p.get_height_e7t92o_k$());
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(p.get_width_j0q4yl_k$());
    var tmp$ret$2 = multiply(this_2, fromInt(2));
    tmp = compare(tmp_1, tmp$ret$2) <= 0;
  }
  if (tmp)
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(sourceWidth, 3) / 100 | 0;
  var xt = Math.max(2, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(sourceHeight, 3) / 100 | 0;
  var yt = Math.max(2, b_0);
  return isSpanningPanel$onSide(regions, p, sourceWidth, yt, xt, true) || isSpanningPanel$onSide(regions, p, sourceWidth, yt, xt, false);
}
function naturalThenOverlap($this, view, w, h, autoFit, inkAt) {
  var tmp0_elvis_lhs = recoverNaturalTiers($this, view, w, h, autoFit, inkAt);
  return tmp0_elvis_lhs == null ? readableOverlap($this, view, w, h, autoFit, inkAt) : tmp0_elvis_lhs;
}
function recoverNaturalTiers($this, view, w, h, autoFit, inkAt) {
  var p = view.region_1;
  if (p.get_width_j0q4yl_k$() < 120 || p.get_height_e7t92o_k$() < 160)
    return null;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(p.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.div' call
  var this_1 = multiply(this_0, fromInt(18));
  var tmp$ret$1 = divide(this_1, fromInt(100));
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = convertToInt(tmp$ret$1);
  var minHeight = Math.max(24, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = p.get_height_e7t92o_k$() / 320 | 0;
  var dy = Math.max(1, b_0);
  // Inline function 'kotlin.Long.plus' call
  var this_2 = fromInt(p.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.div' call
  var this_3 = add(this_2, fromInt(159));
  var tmp$ret$5 = divide(this_3, fromInt(160));
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = convertToInt(tmp$ret$5);
  var dx = Math.max(1, b_1);
  var band = coerceIn_0(p.get_height_e7t92o_k$() / 200 | 0, 2, 6);
  var railReach = coerceIn_0(p.get_height_e7t92o_k$() / 25 | 0, 8, 48);
  // Inline function 'kotlin.collections.mutableListOf' call
  var candidates = ArrayList_init_$Create$();
  var start = {_v: -1};
  var last = {_v: -1};
  var nestedFirst = p.top_1 + minHeight | 0;
  var nestedLast = p.bottom_1 - minHeight | 0;
  if (dy <= 0)
    THROW_IAE('Step must be positive, was: ' + dy + '.');
  var inductionVariable = nestedFirst;
  var last_0 = getProgressionLastElement(nestedFirst, nestedLast, dy);
  if (inductionVariable <= last_0)
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + dy | 0;
      if (recoverNaturalTiers$sampledFraction(p, dx, inkAt, y) === 0.0) {
        if (start._v < 0) {
          start._v = y;
        }
        last._v = y;
      } else {
        recoverNaturalTiers$finish(start, last, band, candidates);
      }
    }
     while (!(y === last_0));
  recoverNaturalTiers$finish(start, last, band, candidates);
  var mid = p.top_1 + (p.get_height_e7t92o_k$() / 2 | 0) | 0;
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp = PanelReadableSliceRefiner$recoverNaturalTiers$lambda(mid);
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_4 = new sam$kotlin_Comparator$0_15(tmp);
  var tmp_0 = PanelReadableSliceRefiner$recoverNaturalTiers$lambda_0(this_4);
  var tmp$ret$9 = new sam$kotlin_Comparator$0_15(tmp_0);
  // Inline function 'kotlin.collections.filter' call
  var tmp0 = take(sortedWith(candidates, tmp$ret$9), 8);
  // Inline function 'kotlin.collections.filterTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    if (recoverNaturalTiers$verified(railReach, p, band, inkAt, dx, element)) {
      destination.add_utx5q5_k$(element);
    }
  }
  var cuts = destination;
  var inductionVariable_0 = 0;
  var last_1 = cuts.get_size_woubt6_k$() - 1 | 0;
  if (inductionVariable_0 <= last_1)
    do {
      var i = inductionVariable_0;
      inductionVariable_0 = inductionVariable_0 + 1 | 0;
      var inductionVariable_1 = i + 1 | 0;
      var last_2 = cuts.get_size_woubt6_k$();
      if (inductionVariable_1 < last_2)
        do {
          var j = inductionVariable_1;
          inductionVariable_1 = inductionVariable_1 + 1 | 0;
          var tmp0_safe_receiver = recoverNaturalTiers$plan(p, minHeight, autoFit, w, h, view, inkAt, listOf_0([cuts.get_c1px32_k$(i), cuts.get_c1px32_k$(j)]));
          if (tmp0_safe_receiver == null)
            null;
          else {
            // Inline function 'kotlin.let' call
            return tmp0_safe_receiver;
          }
        }
         while (inductionVariable_1 < last_2);
    }
     while (inductionVariable_0 <= last_1);
  var _iterator__ex2g4s_0 = cuts.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var cut = _iterator__ex2g4s_0.next_20eer_k$();
    var tmp1_safe_receiver = recoverNaturalTiers$plan(p, minHeight, autoFit, w, h, view, inkAt, listOf(cut));
    if (tmp1_safe_receiver == null)
      null;
    else {
      // Inline function 'kotlin.let' call
      return tmp1_safe_receiver;
    }
  }
  return null;
}
function readableOverlap($this, view, w, h, autoFit, inkAt) {
  var p = view.region_1;
  var tmp0_elvis_lhs = overlapHalves$default($this, view, w, h, autoFit);
  var tmp;
  if (tmp0_elvis_lhs == null) {
    return null;
  } else {
    tmp = tmp0_elvis_lhs;
  }
  var centered = tmp;
  // Inline function 'kotlin.takeIf' call
  var tmp_0;
  if (hasZoomGain(PanelReadableSliceRefiner_instance, view, centered, w, h, inkAt)) {
    tmp_0 = centered;
  } else {
    tmp_0 = null;
  }
  var old = tmp_0;
  if (old == null)
    return null;
  if (p.get_width_j0q4yl_k$() < 120 || p.get_height_e7t92o_k$() < 160)
    return old;
  var midpoint = p.top_1 + (p.get_height_e7t92o_k$() / 2 | 0) | 0;
  var band = coerceIn_0(p.get_height_e7t92o_k$() / 120 | 0, 2, 12);
  var reach = p.get_height_e7t92o_k$() / 10 | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = reach / 16 | 0;
  var step = Math.max(1, b);
  var tmp0 = new Long(1, 0);
  // Inline function 'kotlin.Long.plus' call
  var this_0 = fromInt(p.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.div' call
  var this_1 = add(this_0, fromInt(159));
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = divide(this_1, fromInt(160));
  var tmp$ret$5 = compare(tmp0, b_0) >= 0 ? tmp0 : b_0;
  var dx = convertToInt(tmp$ret$5);
  var centerInk = readableOverlap$inkFraction(dx, band, p, inkAt, midpoint, false);
  if (centerInk <= 0.12)
    return old;
  // Inline function 'kotlin.collections.mutableListOf' call
  var candidates = ArrayList_init_$Create$();
  var nestedFirst = midpoint - reach | 0;
  var nestedLast = midpoint + reach | 0;
  if (step <= 0)
    THROW_IAE('Step must be positive, was: ' + step + '.');
  var inductionVariable = nestedFirst;
  var last = getProgressionLastElement(nestedFirst, nestedLast, step);
  if (inductionVariable <= last)
    $l$loop: do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step | 0;
      if (abs_0(y - midpoint | 0) < band)
        continue $l$loop;
      var score = readableOverlap$inkFraction(dx, band, p, inkAt, y, false);
      if (score <= 0.04 && centerInk - score >= 0.12) {
        candidates.add_utx5q5_k$(to(y, score));
      }
    }
     while (!(y === last));
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_1 = PanelReadableSliceRefiner$readableOverlap$lambda(midpoint);
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_2 = new sam$kotlin_Comparator$0_16(tmp_1);
  var tmp_2 = PanelReadableSliceRefiner$readableOverlap$lambda_0(this_2);
  // Inline function 'kotlin.comparisons.thenBy' call
  var this_3 = new sam$kotlin_Comparator$0_16(tmp_2);
  var tmp_3 = PanelReadableSliceRefiner$readableOverlap$lambda_1(this_3);
  var tmp$ret$9 = new sam$kotlin_Comparator$0_16(tmp_3);
  var sorted = sortedWith(candidates, tmp$ret$9);
  var _iterator__ex2g4s = take(sorted, 3).iterator_jk1svi_k$();
  $l$loop_3: while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var y_0 = _iterator__ex2g4s.next_20eer_k$().component1_7eebsc_k$();
    if (readableOverlap$inkFraction(dx, band, p, inkAt, y_0, true) > 0.04)
      continue $l$loop_3;
    var tmp1_elvis_lhs = overlapHalves($this, view, w, h, autoFit, y_0 - midpoint | 0);
    var tmp_4;
    if (tmp1_elvis_lhs == null) {
      continue $l$loop_3;
    } else {
      tmp_4 = tmp1_elvis_lhs;
    }
    var shifted = tmp_4;
    if (!hasZoomGain($this, view, shifted, w, h, inkAt))
      continue $l$loop_3;
    // Inline function 'kotlin.collections.map' call
    // Inline function 'kotlin.collections.mapTo' call
    var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(shifted, 10));
    var _iterator__ex2g4s_0 = shifted.iterator_jk1svi_k$();
    while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
      var item = _iterator__ex2g4s_0.next_20eer_k$();
      var tmp$ret$10 = item.region_1;
      destination.add_utx5q5_k$(tmp$ret$10);
    }
    if (!$this.coversSourceRow_gb3xyg_k$(p, destination))
      continue $l$loop_3;
    return shifted;
  }
  return old;
}
function overlapHalves($this, view, w, h, autoFit, shift) {
  var p = view.region_1;
  if (p.get_height_e7t92o_k$() < 16)
    return null;
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(p.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.div' call
  var this_1 = multiply(this_0, fromInt(56));
  var tmp$ret$1 = divide(this_1, fromInt(100));
  var first = p.copy$default_3bk1ze_k$(VOID, VOID, VOID, (p.top_1 + convertToInt(tmp$ret$1) | 0) + shift | 0);
  // Inline function 'kotlin.Long.times' call
  var this_2 = fromInt(p.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.div' call
  var this_3 = multiply(this_2, fromInt(44));
  var tmp$ret$3 = divide(this_3, fromInt(100));
  var second = p.copy$default_3bk1ze_k$(VOID, (p.top_1 + convertToInt(tmp$ret$3) | 0) + shift | 0);
  if (first.bottom_1 <= second.top_1 || first.get_height_e7t92o_k$() <= 0 || second.get_height_e7t92o_k$() <= 0 || first.bottom_1 > p.bottom_1 || second.top_1 < p.top_1)
    return null;
  // Inline function 'kotlin.collections.map' call
  var this_4 = listOf_0([first, second]);
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_4, 10));
  var _iterator__ex2g4s = this_4.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s.next_20eer_k$();
    var tmp$ret$4 = new PanelFitSlice(item, autoFit ? PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(item, w, h) : view.landscape_1);
    destination.add_utx5q5_k$(tmp$ret$4);
  }
  return destination;
}
function overlapHalves$default($this, view, w, h, autoFit, shift, $super) {
  shift = shift === VOID ? 0 : shift;
  return overlapHalves($this, view, w, h, autoFit, shift);
}
function hasZoomGain($this, original, halves, w, h, inkAt) {
  var old = hasZoomGain$scale(w, h, original);
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.all' call
    var tmp;
    if (isInterface(halves, Collection)) {
      tmp = halves.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = true;
      break $l$block_0;
    }
    var _iterator__ex2g4s = halves.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (!(hasZoomGain$scale(w, h, element) >= old * 1.05 && !PanelSafeSlicePlanner_instance.isSparse_jeq2ly_k$(element.region_1, inkAt))) {
        tmp$ret$0 = false;
        break $l$block_0;
      }
    }
    tmp$ret$0 = true;
  }
  return tmp$ret$0;
}
function intersectArea($this, a, b) {
  var tmp0 = a.right_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = b.right_1;
  var tmp = Math.min(tmp0, b_0);
  var tmp0_0 = a.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = b.left_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = tmp - Math.max(tmp0_0, b_1) | 0;
  var tmp$ret$2 = Math.max(0, b_2);
  var tmp0_1 = fromInt(tmp$ret$2);
  var tmp0_2 = a.bottom_1;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_3 = b.bottom_1;
  var tmp_0 = Math.min(tmp0_2, b_3);
  var tmp0_3 = a.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_4 = b.top_1;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_5 = tmp_0 - Math.max(tmp0_3, b_4) | 0;
  // Inline function 'kotlin.Long.times' call
  var other = Math.max(0, b_5);
  return multiply(tmp0_1, fromInt(other));
}
function sam$kotlin_Comparator$0_13(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_13).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_13).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_13).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_13).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_13).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_14(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_14).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_14).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_14).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_14).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_14).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_15(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_15).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_15).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_15).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_15).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_15).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function sam$kotlin_Comparator$0_16(function_0) {
  this.function_1 = function_0;
}
protoOf(sam$kotlin_Comparator$0_16).compare_bczr_k$ = function (a, b) {
  return this.function_1(a, b);
};
protoOf(sam$kotlin_Comparator$0_16).compare = function (a, b) {
  return this.compare_bczr_k$(a, b);
};
protoOf(sam$kotlin_Comparator$0_16).getFunctionDelegate_jtodtf_k$ = function () {
  return this.function_1;
};
protoOf(sam$kotlin_Comparator$0_16).equals = function (other) {
  var tmp;
  if (!(other == null) ? isInterface(other, Comparator) : false) {
    var tmp_0;
    if (!(other == null) ? isInterface(other, FunctionAdapter) : false) {
      tmp_0 = equals(this.getFunctionDelegate_jtodtf_k$(), other.getFunctionDelegate_jtodtf_k$());
    } else {
      tmp_0 = false;
    }
    tmp = tmp_0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(sam$kotlin_Comparator$0_16).hashCode = function () {
  return hashCode_0(this.getFunctionDelegate_jtodtf_k$());
};
function looksLikeOneFramedPanel$vertical($p, stepY, xBand, $inkAt, fromLeft) {
  var hits = 0;
  var n = 0;
  var progression = step(until($p.top_1, $p.bottom_1), stepY);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      n = n + 1 | 0;
      var found = false;
      var tmp = until(0, xBand);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b = xBand / 6 | 0;
      var tmp$ret$0 = Math.max(1, b);
      var progression_0 = step(tmp, tmp$ret$0);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        $l$loop: do {
          var dx = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          var x = fromLeft ? $p.left_1 + dx | 0 : ($p.right_1 - dx | 0) - 1 | 0;
          if ($inkAt(x, y)) {
            found = true;
            break $l$loop;
          }
        }
         while (!(dx === last_0));
      if (found) {
        hits = hits + 1 | 0;
      }
    }
     while (!(y === last));
  return n > 0 ? hits / n : 0.0;
}
function looksLikeOneFramedPanel$horizontal($p, stepX, yBand, $inkAt, fromTop) {
  var hits = 0;
  var n = 0;
  var progression = step(until($p.left_1, $p.right_1), stepX);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      n = n + 1 | 0;
      var found = false;
      var tmp = until(0, yBand);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b = yBand / 6 | 0;
      var tmp$ret$0 = Math.max(1, b);
      var progression_0 = step(tmp, tmp$ret$0);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        $l$loop: do {
          var dy = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          var y = fromTop ? $p.top_1 + dy | 0 : ($p.bottom_1 - dy | 0) - 1 | 0;
          if ($inkAt(x, y)) {
            found = true;
            break $l$loop;
          }
        }
         while (!(dy === last_0));
      if (found) {
        hits = hits + 1 | 0;
      }
    }
     while (!(x === last));
  return n > 0 ? hits / n : 0.0;
}
function refine$protected($protectedRegions, region) {
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.any' call
    var tmp;
    if (isInterface($protectedRegions, Collection)) {
      tmp = $protectedRegions.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = false;
      break $l$block_0;
    }
    var _iterator__ex2g4s = $protectedRegions.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (element.equals(region)) {
        tmp$ret$0 = true;
        break $l$block_0;
      }
    }
    tmp$ret$0 = false;
  }
  return tmp$ret$0;
}
function isSpanningPanel$onSide($regions, $p, $sourceWidth, yt, xt, left) {
  // Inline function 'kotlin.collections.filter' call
  // Inline function 'kotlin.collections.filterTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s = $regions.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var element = _iterator__ex2g4s.next_20eer_k$();
    var tmp;
    var tmp_0;
    var tmp_1;
    var tmp_2;
    var tmp_3;
    if (!element.equals($p)) {
      // Inline function 'kotlin.Long.times' call
      var this_0 = fromInt(element.get_width_j0q4yl_k$());
      var tmp_4 = multiply(this_0, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_1 = fromInt($sourceWidth);
      var tmp$ret$1 = multiply(this_1, fromInt(16));
      tmp_3 = compare(tmp_4, tmp$ret$1) >= 0;
    } else {
      tmp_3 = false;
    }
    if (tmp_3) {
      // Inline function 'kotlin.Long.times' call
      var this_2 = fromInt(element.get_height_e7t92o_k$());
      var tmp_5 = multiply(this_2, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_3 = fromInt($p.get_height_e7t92o_k$());
      var tmp$ret$3 = multiply(this_3, fromInt(18));
      tmp_2 = compare(tmp_5, tmp$ret$3) >= 0;
    } else {
      tmp_2 = false;
    }
    if (tmp_2) {
      tmp_1 = element.top_1 >= ($p.top_1 - yt | 0);
    } else {
      tmp_1 = false;
    }
    if (tmp_1) {
      tmp_0 = element.bottom_1 <= ($p.bottom_1 + yt | 0);
    } else {
      tmp_0 = false;
    }
    if (tmp_0) {
      tmp = left ? abs_0(element.right_1 - $p.left_1 | 0) <= xt : abs_0(element.left_1 - $p.right_1 | 0) <= xt;
    } else {
      tmp = false;
    }
    if (tmp) {
      destination.add_utx5q5_k$(element);
    }
  }
  // Inline function 'kotlin.collections.sortedBy' call
  // Inline function 'kotlin.comparisons.compareBy' call
  var tmp_6 = PanelReadableSliceRefiner$isSpanningPanel$onSide$lambda;
  var tmp$ret$7 = new sam$kotlin_Comparator$0_14(tmp_6);
  var neighbors = sortedWith(destination, tmp$ret$7);
  if (!(neighbors.get_size_woubt6_k$() === 2))
    return false;
  // Inline function 'kotlin.collections.component1' call
  var a = neighbors.get_c1px32_k$(0);
  // Inline function 'kotlin.collections.component2' call
  var b = neighbors.get_c1px32_k$(1);
  return abs_0(a.top_1 - $p.top_1 | 0) <= yt && abs_0(b.bottom_1 - $p.bottom_1 | 0) <= yt && abs_0(a.bottom_1 - b.top_1 | 0) <= yt && a.top_1 < b.top_1 && a.bottom_1 < b.bottom_1;
}
function recoverNaturalTiers$sampledFraction(p, dx, $inkAt, y) {
  var count = 0;
  var ink = 0;
  var progression = step(until(p.left_1, p.right_1), dx);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      count = count + 1 | 0;
      if ($inkAt(x, y)) {
        ink = ink + 1 | 0;
      }
    }
     while (!(x === last));
  return ink / count;
}
function recoverNaturalTiers$finish(start, last, band, candidates) {
  if (start._v >= 0 && (last._v - start._v | 0) >= imul_0(band, 2)) {
    candidates.add_utx5q5_k$(start._v + ((last._v - start._v | 0) / 2 | 0) | 0);
  }
  start._v = -1;
}
function recoverNaturalTiers$verified(railReach, p, band, $inkAt, dx, y) {
  if ((y - railReach | 0) < p.top_1 || (y + railReach | 0) >= p.bottom_1)
    return false;
  var inductionVariable = y - band | 0;
  var last = y + band | 0;
  if (inductionVariable <= last)
    do {
      var yy = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var inductionVariable_0 = p.left_1;
      var last_0 = p.right_1;
      if (inductionVariable_0 < last_0)
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          if ($inkAt(x, yy))
            return false;
        }
         while (inductionVariable_0 < last_0);
    }
     while (!(yy === last));
  var tmp0 = until(y - railReach | 0, y - band | 0);
  var tmp$ret$1;
  $l$block: {
    // Inline function 'kotlin.collections.firstOrNull' call
    var inductionVariable_1 = tmp0.first_1;
    var last_1 = tmp0.last_1;
    if (inductionVariable_1 <= last_1)
      do {
        var element = inductionVariable_1;
        inductionVariable_1 = inductionVariable_1 + 1 | 0;
        var it = element;
        if (recoverNaturalTiers$sampledFraction(p, dx, $inkAt, it) >= 0.7) {
          tmp$ret$1 = element;
          break $l$block;
        }
      }
       while (!(element === last_1));
    tmp$ret$1 = null;
  }
  var upper = tmp$ret$1;
  var tmp0_0 = numberRangeToNumber((y + band | 0) + 1 | 0, y + railReach | 0);
  var tmp$ret$3;
  $l$block_0: {
    // Inline function 'kotlin.collections.firstOrNull' call
    var inductionVariable_2 = tmp0_0.first_1;
    var last_2 = tmp0_0.last_1;
    if (inductionVariable_2 <= last_2)
      do {
        var element_0 = inductionVariable_2;
        inductionVariable_2 = inductionVariable_2 + 1 | 0;
        var it_0 = element_0;
        if (recoverNaturalTiers$sampledFraction(p, dx, $inkAt, it_0) >= 0.7) {
          tmp$ret$3 = element_0;
          break $l$block_0;
        }
      }
       while (!(element_0 === last_2));
    tmp$ret$3 = null;
  }
  var lower = tmp$ret$3;
  if (upper == null || lower == null)
    return false;
  return recoverNaturalTiers$verified$rail(p, $inkAt, dx, upper) && recoverNaturalTiers$verified$rail(p, $inkAt, dx, lower);
}
function recoverNaturalTiers$verified$rail(p, $inkAt, dx, yy) {
  if (recoverNaturalTiers$sampledFraction(p, dx, $inkAt, yy) < 0.7)
    return false;
  var ink = 0;
  var inductionVariable = p.left_1;
  var last = p.right_1;
  if (inductionVariable < last)
    do {
      var x = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      if ($inkAt(x, yy)) {
        ink = ink + 1 | 0;
      }
    }
     while (inductionVariable < last);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(ink);
  var tmp = multiply(this_0, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(p.get_width_j0q4yl_k$());
  var tmp$ret$1 = multiply(this_1, fromInt(70));
  return compare(tmp, tmp$ret$1) >= 0;
}
function recoverNaturalTiers$plan(p, minHeight, $autoFit, $w, $h, $view, $inkAt, seams) {
  var edges = plus(plus(listOf(p.top_1), sorted(seams)), listOf(p.bottom_1));
  var tmp0 = zipWithNext(edges);
  var tmp$ret$0;
  $l$block_0: {
    // Inline function 'kotlin.collections.any' call
    var tmp;
    if (isInterface(tmp0, Collection)) {
      tmp = tmp0.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$0 = false;
      break $l$block_0;
    }
    var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      var a = element.component1_7eebsc_k$();
      var b = element.component2_7eebsb_k$();
      if ((b - a | 0) < minHeight) {
        tmp$ret$0 = true;
        break $l$block_0;
      }
    }
    tmp$ret$0 = false;
  }
  if (tmp$ret$0)
    return null;
  // Inline function 'kotlin.collections.map' call
  var this_0 = zipWithNext(edges);
  // Inline function 'kotlin.collections.mapTo' call
  var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_0, 10));
  var _iterator__ex2g4s_0 = this_0.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var item = _iterator__ex2g4s_0.next_20eer_k$();
    var a_0 = item.component1_7eebsc_k$();
    var b_0 = item.component2_7eebsb_k$();
    var r = p.copy$default_3bk1ze_k$(VOID, a_0, VOID, b_0);
    var tmp$ret$2 = new PanelFitSlice(r, $autoFit ? PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(r, $w, $h) : $view.landscape_1);
    destination.add_utx5q5_k$(tmp$ret$2);
  }
  var parts = destination;
  // Inline function 'kotlin.takeIf' call
  var tmp_0;
  var tmp_1;
  var tmp_2 = PanelReadableSliceRefiner_instance;
  // Inline function 'kotlin.collections.map' call
  // Inline function 'kotlin.collections.mapTo' call
  var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(parts, 10));
  var _iterator__ex2g4s_1 = parts.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
    var item_0 = _iterator__ex2g4s_1.next_20eer_k$();
    var tmp$ret$5 = item_0.region_1;
    destination_0.add_utx5q5_k$(tmp$ret$5);
  }
  if (tmp_2.coversSourceRow_gb3xyg_k$(p, destination_0)) {
    tmp_1 = hasZoomGain(PanelReadableSliceRefiner_instance, $view, parts, $w, $h, $inkAt);
  } else {
    tmp_1 = false;
  }
  if (tmp_1) {
    tmp_0 = parts;
  } else {
    tmp_0 = null;
  }
  return tmp_0;
}
function readableOverlap$inkFraction(dx, band, p, $inkAt, y, fullWidth) {
  var worst = 0.0;
  var sample = fullWidth ? 1 : dx;
  var offsets = fullWidth ? toList(numberRangeToNumber(-band | 0, band)) : distinct(listOf_0([-band | 0, (-band | 0) / 2 | 0, 0, band / 2 | 0, band]));
  var _iterator__ex2g4s = offsets.iterator_jk1svi_k$();
  while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
    var offset = _iterator__ex2g4s.next_20eer_k$();
    var ink = 0;
    var n = 0;
    var progression = step(until(p.left_1, p.right_1), sample);
    var inductionVariable = progression.first_1;
    var last = progression.last_1;
    var step_0 = progression.step_1;
    if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
      do {
        var x = inductionVariable;
        inductionVariable = inductionVariable + step_0 | 0;
        if ($inkAt(x, y + offset | 0)) {
          ink = ink + 1 | 0;
        }
        n = n + 1 | 0;
      }
       while (!(x === last));
    if (n > 0) {
      var tmp0 = worst;
      // Inline function 'kotlin.comparisons.maxOf' call
      var b = ink / n;
      worst = Math.max(tmp0, b);
    }
    if (fullWidth && worst > 0.04)
      return worst;
  }
  return worst;
}
function hasZoomGain$scale($w, $h, view) {
  var tmp;
  if (view.landscape_1) {
    // Inline function 'kotlin.comparisons.maxOf' call
    tmp = Math.max($w, $h);
  } else {
    // Inline function 'kotlin.comparisons.minOf' call
    tmp = Math.min($w, $h);
  }
  var vw = tmp;
  var tmp_0;
  if (view.landscape_1) {
    // Inline function 'kotlin.comparisons.minOf' call
    tmp_0 = Math.min($w, $h);
  } else {
    // Inline function 'kotlin.comparisons.maxOf' call
    tmp_0 = Math.max($w, $h);
  }
  var vh = tmp_0;
  var tmp0 = vw / view.region_1.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = vh / view.region_1.get_height_e7t92o_k$();
  return Math.min(tmp0, b);
}
function PanelReadableSliceRefiner$coversSourceRow$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.first_1;
  var tmp$ret$1 = b.first_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelReadableSliceRefiner$recoverNaturalTiers$lambda($mid) {
  return function (a, b) {
    // Inline function 'kotlin.comparisons.compareValuesBy' call
    var tmp = abs_0(a - $mid | 0);
    var tmp$ret$1 = abs_0(b - $mid | 0);
    return compareValues(tmp, tmp$ret$1);
  };
}
function PanelReadableSliceRefiner$recoverNaturalTiers$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a;
      tmp = compareValues(tmp_0, b);
    }
    return tmp;
  };
}
function PanelReadableSliceRefiner$readableOverlap$lambda($midpoint) {
  return function (a, b) {
    // Inline function 'kotlin.comparisons.compareValuesBy' call
    var tmp = abs_0(a.first_1 - $midpoint | 0);
    var tmp$ret$1 = abs_0(b.first_1 - $midpoint | 0);
    return compareValues(tmp, tmp$ret$1);
  };
}
function PanelReadableSliceRefiner$readableOverlap$lambda_0($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.second_1;
      var tmp$ret$1 = b.second_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelReadableSliceRefiner$readableOverlap$lambda_1($this) {
  return function (a, b) {
    var previousCompare = $this.compare(a, b);
    var tmp;
    if (!(previousCompare === 0)) {
      tmp = previousCompare;
    } else {
      // Inline function 'kotlin.comparisons.compareValuesBy' call
      var tmp_0 = a.first_1;
      var tmp$ret$1 = b.first_1;
      tmp = compareValues(tmp_0, tmp$ret$1);
    }
    return tmp;
  };
}
function PanelReadableSliceRefiner$isSpanningPanel$onSide$lambda(a, b) {
  // Inline function 'kotlin.comparisons.compareValuesBy' call
  var tmp = a.top_1;
  var tmp$ret$1 = b.top_1;
  return compareValues(tmp, tmp$ret$1);
}
function PanelReadableSliceRefiner() {
  this.X4_WIDTH_1 = 480;
  this.X4_HARD_PIXELS_1 = 43;
  this.X4_SOFT_PIXELS_1 = 87;
  this.MAX_VIEWS_1 = 32;
}
protoOf(PanelReadableSliceRefiner).fittedMinimumX4Pixels_lpc4eg_k$ = function (slice, portraitWidth, portraitHeight) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(slice.region_1.get_width_j0q4yl_k$() > 0 && slice.region_1.get_height_e7t92o_k$() > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(portraitWidth > 0 && portraitHeight > 0)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  var tmp;
  if (slice.landscape_1) {
    // Inline function 'kotlin.comparisons.maxOf' call
    tmp = Math.max(portraitWidth, portraitHeight);
  } else {
    // Inline function 'kotlin.comparisons.minOf' call
    tmp = Math.min(portraitWidth, portraitHeight);
  }
  var vw = tmp;
  var tmp_0;
  if (slice.landscape_1) {
    // Inline function 'kotlin.comparisons.minOf' call
    tmp_0 = Math.min(portraitWidth, portraitHeight);
  } else {
    // Inline function 'kotlin.comparisons.maxOf' call
    tmp_0 = Math.max(portraitWidth, portraitHeight);
  }
  var vh = tmp_0;
  var tmp0 = vw / slice.region_1.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = vh / slice.region_1.get_height_e7t92o_k$();
  var scale = Math.min(tmp0, b);
  var tmp0_0 = slice.region_1.get_width_j0q4yl_k$() * scale;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_0 = slice.region_1.get_height_e7t92o_k$() * scale;
  var displayedMin = Math.min(tmp0_0, b_0);
  var tmp_1 = displayedMin * 480;
  // Inline function 'kotlin.comparisons.minOf' call
  return tmp_1 / Math.min(portraitWidth, portraitHeight);
};
protoOf(PanelReadableSliceRefiner).coversSourceRow_gb3xyg_k$ = function (outer, parts) {
  var tmp;
  if (parts.isEmpty_y1axqb_k$()) {
    tmp = true;
  } else {
    var tmp$ret$0;
    $l$block_0: {
      // Inline function 'kotlin.collections.any' call
      var tmp_0;
      if (isInterface(parts, Collection)) {
        tmp_0 = parts.isEmpty_y1axqb_k$();
      } else {
        tmp_0 = false;
      }
      if (tmp_0) {
        tmp$ret$0 = false;
        break $l$block_0;
      }
      var _iterator__ex2g4s = parts.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        if (element.left_1 < outer.left_1 || element.top_1 < outer.top_1 || element.right_1 > outer.right_1 || element.bottom_1 > outer.bottom_1 || element.get_width_j0q4yl_k$() <= 0 || element.get_height_e7t92o_k$() <= 0) {
          tmp$ret$0 = true;
          break $l$block_0;
        }
      }
      tmp$ret$0 = false;
    }
    tmp = tmp$ret$0;
  }
  if (tmp)
    return false;
  // Inline function 'kotlin.collections.flatMap' call
  // Inline function 'kotlin.collections.flatMapTo' call
  var destination = ArrayList_init_$Create$();
  var _iterator__ex2g4s_0 = parts.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var element_0 = _iterator__ex2g4s_0.next_20eer_k$();
    var list = listOf_0([element_0.top_1, element_0.bottom_1]);
    addAll(destination, list);
  }
  var yCuts = sorted(distinct(plus(destination, listOf_0([outer.top_1, outer.bottom_1]))));
  var inductionVariable = 0;
  var last = get_lastIndex_2(yCuts);
  if (inductionVariable < last)
    $l$loop: do {
      var i = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var top = yCuts.get_c1px32_k$(i);
      var bottom = yCuts.get_c1px32_k$(i + 1 | 0);
      if (bottom <= top)
        continue $l$loop;
      // Inline function 'kotlin.collections.filter' call
      // Inline function 'kotlin.collections.filterTo' call
      var destination_0 = ArrayList_init_$Create$();
      var _iterator__ex2g4s_1 = parts.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
        var element_1 = _iterator__ex2g4s_1.next_20eer_k$();
        if (element_1.top_1 <= top && element_1.bottom_1 >= bottom) {
          destination_0.add_utx5q5_k$(element_1);
        }
      }
      // Inline function 'kotlin.collections.map' call
      // Inline function 'kotlin.collections.mapTo' call
      var destination_1 = ArrayList_init_$Create$_0(collectionSizeOrDefault(destination_0, 10));
      var _iterator__ex2g4s_2 = destination_0.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
        var item = _iterator__ex2g4s_2.next_20eer_k$();
        var tmp$ret$8 = to(item.left_1, item.right_1);
        destination_1.add_utx5q5_k$(tmp$ret$8);
      }
      // Inline function 'kotlin.collections.sortedBy' call
      // Inline function 'kotlin.comparisons.compareBy' call
      var tmp_1 = PanelReadableSliceRefiner$coversSourceRow$lambda;
      var tmp$ret$11 = new sam$kotlin_Comparator$0_13(tmp_1);
      var spans = sortedWith(destination_1, tmp$ret$11);
      var x = outer.left_1;
      var _iterator__ex2g4s_3 = spans.iterator_jk1svi_k$();
      $l$loop_0: while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
        var _destruct__k2r9zo = _iterator__ex2g4s_3.next_20eer_k$();
        var left = _destruct__k2r9zo.component1_7eebsc_k$();
        var right = _destruct__k2r9zo.component2_7eebsb_k$();
        if (left > x)
          return false;
        // Inline function 'kotlin.comparisons.maxOf' call
        var a = x;
        x = Math.max(a, right);
        if (x >= outer.right_1)
          break $l$loop_0;
      }
      if (x < outer.right_1)
        return false;
    }
     while (inductionVariable < last);
  return true;
};
protoOf(PanelReadableSliceRefiner).looksLikeOneFramedPanel_uab3zp_k$ = function (p, inkAt) {
  if (p.get_width_j0q4yl_k$() < 120 || p.get_height_e7t92o_k$() < 160)
    return false;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = imul_0(p.get_width_j0q4yl_k$(), 6) / 100 | 0;
  var xBand = Math.max(3, b);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = imul_0(p.get_height_e7t92o_k$(), 6) / 100 | 0;
  var yBand = Math.max(3, b_0);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_1 = p.get_width_j0q4yl_k$() / 120 | 0;
  var stepX = Math.max(1, b_1);
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_2 = p.get_height_e7t92o_k$() / 120 | 0;
  var stepY = Math.max(1, b_2);
  var edges = listOf_0([looksLikeOneFramedPanel$vertical(p, stepY, xBand, inkAt, true), looksLikeOneFramedPanel$vertical(p, stepY, xBand, inkAt, false), looksLikeOneFramedPanel$horizontal(p, stepX, yBand, inkAt, true), looksLikeOneFramedPanel$horizontal(p, stepX, yBand, inkAt, false)]);
  var tmp$ret$4;
  $l$block: {
    // Inline function 'kotlin.collections.count' call
    var tmp;
    if (isInterface(edges, Collection)) {
      tmp = edges.isEmpty_y1axqb_k$();
    } else {
      tmp = false;
    }
    if (tmp) {
      tmp$ret$4 = 0;
      break $l$block;
    }
    var count = 0;
    var _iterator__ex2g4s = edges.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if (element >= 0.76) {
        count = count + 1 | 0;
        checkCountOverflow(count);
      }
    }
    tmp$ret$4 = count;
  }
  return tmp$ret$4 === 4;
};
protoOf(PanelReadableSliceRefiner).refine_qe9sgh_k$ = function (input, sourceWidth, sourceHeight, portraitWidth, portraitHeight, inkAt, protectedRegions, autoFit, recoverInnerPanels, allowSingleEdgeZoom, enlargeOversizedSplits, minimumScreenFillPercent, requireZoomGain) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(sourceWidth > 0 && sourceHeight > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(portraitWidth > 0 && portraitHeight > 0)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  var tmp;
  // Inline function 'kotlin.collections.isNotEmpty' call
  if (!input.isEmpty_y1axqb_k$()) {
    tmp = input.get_size_woubt6_k$() <= 32;
  } else {
    tmp = false;
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!tmp) {
    var message_1 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_1));
  }
  if (input.get_size_woubt6_k$() < 2 && !allowSingleEdgeZoom)
    return input;
  var views = toMutableList(input);
  var i = 0;
  $l$loop_3: while (i < views.get_size_woubt6_k$() && views.get_size_woubt6_k$() >= 2) {
    var item = views.get_c1px32_k$(i);
    if (refine$protected(protectedRegions, item.region_1)) {
      i = i + 1 | 0;
      continue $l$loop_3;
    }
    var fitted = this.fittedMinimumX4Pixels_lpc4eg_k$(item, portraitWidth, portraitHeight);
    var hard = fitted < 43;
    var soft = fitted < 87;
    if (!hard && !soft) {
      i = i + 1 | 0;
      continue $l$loop_3;
    }
    var mergeable = hard || PanelSafeSlicePlanner_instance.isSparse_jeq2ly_k$(item.region_1, inkAt);
    if (!mergeable) {
      i = i + 1 | 0;
      continue $l$loop_3;
    }
    // Inline function 'kotlin.collections.filter' call
    var tmp0 = listOf_0([i - 1 | 0, i + 1 | 0]);
    // Inline function 'kotlin.collections.filterTo' call
    var destination = ArrayList_init_$Create$();
    var _iterator__ex2g4s = tmp0.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var element = _iterator__ex2g4s.next_20eer_k$();
      if ((0 <= element ? element <= (views.get_size_woubt6_k$() - 1 | 0) : false) && !refine$protected(protectedRegions, views.get_c1px32_k$(element).region_1) && compatible(PanelReadableSliceRefiner_instance, item.region_1, views.get_c1px32_k$(element).region_1, sourceWidth, sourceHeight)) {
        destination.add_utx5q5_k$(element);
      }
    }
    var neighbors = destination;
    if (neighbors.isEmpty_y1axqb_k$()) {
      i = i + 1 | 0;
      continue $l$loop_3;
    }
    var tmp$ret$13;
    $l$block_0: {
      // Inline function 'kotlin.collections.minByOrNull' call
      var iterator = neighbors.iterator_jk1svi_k$();
      if (!iterator.hasNext_bitz1p_k$()) {
        tmp$ret$13 = null;
        break $l$block_0;
      }
      var minElem = iterator.next_20eer_k$();
      if (!iterator.hasNext_bitz1p_k$()) {
        tmp$ret$13 = minElem;
        break $l$block_0;
      }
      var n = minElem;
      var combined = union(PanelReadableSliceRefiner_instance, item.region_1, views.get_c1px32_k$(n).region_1);
      var tmp0_0 = fromInt(combined.get_width_j0q4yl_k$());
      // Inline function 'kotlin.Long.times' call
      var other = combined.get_height_e7t92o_k$();
      var tmp_0 = multiply(tmp0_0, fromInt(other));
      var tmp0_1 = fromInt(views.get_c1px32_k$(n).region_1.get_width_j0q4yl_k$());
      // Inline function 'kotlin.Long.times' call
      var other_0 = views.get_c1px32_k$(n).region_1.get_height_e7t92o_k$();
      var tmp$ret$15 = multiply(tmp0_1, fromInt(other_0));
      var minValue = subtract(tmp_0, tmp$ret$15);
      do {
        var e = iterator.next_20eer_k$();
        var combined_0 = union(PanelReadableSliceRefiner_instance, item.region_1, views.get_c1px32_k$(e).region_1);
        var tmp0_2 = fromInt(combined_0.get_width_j0q4yl_k$());
        // Inline function 'kotlin.Long.times' call
        var other_1 = combined_0.get_height_e7t92o_k$();
        var tmp_1 = multiply(tmp0_2, fromInt(other_1));
        var tmp0_3 = fromInt(views.get_c1px32_k$(e).region_1.get_width_j0q4yl_k$());
        // Inline function 'kotlin.Long.times' call
        var other_2 = views.get_c1px32_k$(e).region_1.get_height_e7t92o_k$();
        var tmp$ret$18 = multiply(tmp0_3, fromInt(other_2));
        var v = subtract(tmp_1, tmp$ret$18);
        if (compareTo(minValue, v) > 0) {
          minElem = e;
          minValue = v;
        }
      }
       while (iterator.hasNext_bitz1p_k$());
      tmp$ret$13 = minElem;
    }
    var other_3 = tmp$ret$13;
    if (other_3 == null) {
      i = i + 1 | 0;
      continue $l$loop_3;
    }
    var merged = union(this, item.region_1, views.get_c1px32_k$(other_3).region_1);
    var refit = new PanelFitSlice(merged, autoFit ? PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(merged, portraitWidth, portraitHeight) : item.landscape_1);
    // Inline function 'kotlin.comparisons.minOf' call
    var a = i;
    var index = Math.min(a, other_3);
    // Inline function 'kotlin.comparisons.maxOf' call
    var a_0 = i;
    var remove = Math.max(a_0, other_3);
    views.removeAt_6niowx_k$(remove);
    views.removeAt_6niowx_k$(index);
    views.add_dl6gt3_k$(index, refit);
    // Inline function 'kotlin.comparisons.maxOf' call
    var b = index - 1 | 0;
    i = Math.max(0, b);
  }
  if (views.get_size_woubt6_k$() < 2 && !allowSingleEdgeZoom)
    return views;
  // Inline function 'kotlin.collections.mutableListOf' call
  var result = ArrayList_init_$Create$();
  var _iterator__ex2g4s_0 = views.iterator_jk1svi_k$();
  $l$loop_7: while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var view = _iterator__ex2g4s_0.next_20eer_k$();
    var p = view.region_1;
    // Inline function 'kotlin.Long.times' call
    var this_0 = fromInt(p.get_width_j0q4yl_k$());
    var tmp_2 = multiply(this_0, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_1 = fromInt(sourceWidth);
    var tmp$ret$25 = multiply(this_1, fromInt(80));
    var fullWidthRow = compare(tmp_2, tmp$ret$25) >= 0;
    // Inline function 'kotlin.Long.times' call
    var this_2 = fromInt(p.get_height_e7t92o_k$());
    var tmp_3 = multiply(this_2, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_3 = fromInt(sourceHeight);
    var tmp$ret$27 = multiply(this_3, fromInt(50));
    var overHalf = compare(tmp_3, tmp$ret$27) > 0;
    var tmp$ret$28;
    $l$block_2: {
      // Inline function 'kotlin.collections.any' call
      var tmp_4;
      if (isInterface(views, Collection)) {
        tmp_4 = views.isEmpty_y1axqb_k$();
      } else {
        tmp_4 = false;
      }
      if (tmp_4) {
        tmp$ret$28 = false;
        break $l$block_2;
      }
      var _iterator__ex2g4s_1 = views.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_1.hasNext_bitz1p_k$()) {
        var element_0 = _iterator__ex2g4s_1.next_20eer_k$();
        var tmp_5;
        if (!(element_0 === view)) {
          // Inline function 'kotlin.Long.times' call
          var this_4 = intersectArea(PanelReadableSliceRefiner_instance, p, element_0.region_1);
          var tmp_6 = multiply(this_4, fromInt(100));
          var tmp0_4 = fromInt(p.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other_4 = p.get_height_e7t92o_k$();
          // Inline function 'kotlin.Long.times' call
          var this_5 = multiply(tmp0_4, fromInt(other_4));
          var tmp$ret$31 = multiply(this_5, fromInt(5));
          tmp_5 = compare(tmp_6, tmp$ret$31) > 0;
        } else {
          tmp_5 = false;
        }
        if (tmp_5) {
          tmp$ret$28 = true;
          break $l$block_2;
        }
      }
      tmp$ret$28 = false;
    }
    var overlapsOther = tmp$ret$28;
    var tmp_7;
    if (!fullWidthRow && overHalf && requireZoomGain && enlargeOversizedSplits && !refine$protected(protectedRegions, p) && !overlapsOther && (result.get_size_woubt6_k$() + views.get_size_woubt6_k$() | 0) < 32) {
      // Inline function 'kotlin.collections.map' call
      // Inline function 'kotlin.collections.mapTo' call
      var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(views, 10));
      var _iterator__ex2g4s_2 = views.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_2.hasNext_bitz1p_k$()) {
        var item_0 = _iterator__ex2g4s_2.next_20eer_k$();
        var tmp$ret$33 = item_0.region_1;
        destination_0.add_utx5q5_k$(tmp$ret$33);
      }
      tmp_7 = isSpanningPanel(this, p, destination_0, sourceWidth, sourceHeight);
    } else {
      tmp_7 = false;
    }
    if (tmp_7) {
      var tmp_8;
      if (view.landscape_1) {
        // Inline function 'kotlin.comparisons.maxOf' call
        tmp_8 = Math.max(portraitWidth, portraitHeight);
      } else {
        // Inline function 'kotlin.comparisons.minOf' call
        tmp_8 = Math.min(portraitWidth, portraitHeight);
      }
      var vw = tmp_8;
      var tmp_9;
      if (view.landscape_1) {
        // Inline function 'kotlin.comparisons.minOf' call
        tmp_9 = Math.min(portraitWidth, portraitHeight);
      } else {
        // Inline function 'kotlin.comparisons.maxOf' call
        tmp_9 = Math.max(portraitWidth, portraitHeight);
      }
      var vh = tmp_9;
      var poorFit = PanelAutoFit_getInstance().occupiedFraction_6s277v_k$(p, vw, vh) < coerceIn_0(minimumScreenFillPercent, 25, 80) / 100.0;
      var parts = poorFit && !PanelSafeSlicePlanner_instance.isSparse_jeq2ly_k$(p, inkAt) ? naturalThenOverlap(this, view, portraitWidth, portraitHeight, autoFit, inkAt) : null;
      if (!(parts == null))
        result.addAll_h3ej1q_k$(parts);
      else
        result.add_utx5q5_k$(view);
      continue $l$loop_7;
    }
    if (refine$protected(protectedRegions, p) || !fullWidthRow || !overHalf || overlapsOther || (result.get_size_woubt6_k$() + views.get_size_woubt6_k$() | 0) >= 32) {
      result.add_utx5q5_k$(view);
      continue $l$loop_7;
    }
    var recovered = recoverInnerPanels == null ? null : recoverInnerPanels(p);
    var tmp_10;
    var tmp_11;
    var tmp_12;
    var tmp_13;
    if (!(recovered == null)) {
      var containsArg = recovered.get_size_woubt6_k$();
      tmp_13 = 2 <= containsArg ? containsArg <= 6 : false;
    } else {
      tmp_13 = false;
    }
    if (tmp_13) {
      tmp_12 = ((result.get_size_woubt6_k$() + recovered.get_size_woubt6_k$() | 0) + views.get_size_woubt6_k$() | 0) <= 32;
    } else {
      tmp_12 = false;
    }
    if (tmp_12) {
      tmp_11 = this.coversSourceRow_gb3xyg_k$(p, recovered);
    } else {
      tmp_11 = false;
    }
    if (tmp_11) {
      var tmp$ret$40;
      $l$block_4: {
        // Inline function 'kotlin.collections.all' call
        var tmp_14;
        if (isInterface(recovered, Collection)) {
          tmp_14 = recovered.isEmpty_y1axqb_k$();
        } else {
          tmp_14 = false;
        }
        if (tmp_14) {
          tmp$ret$40 = true;
          break $l$block_4;
        }
        var _iterator__ex2g4s_3 = recovered.iterator_jk1svi_k$();
        while (_iterator__ex2g4s_3.hasNext_bitz1p_k$()) {
          var element_1 = _iterator__ex2g4s_3.next_20eer_k$();
          var tmp_15;
          var tmp_16;
          // Inline function 'kotlin.Long.times' call
          var this_6 = fromInt(element_1.get_width_j0q4yl_k$());
          var tmp_17 = multiply(this_6, fromInt(100));
          // Inline function 'kotlin.Long.times' call
          var this_7 = fromInt(p.get_width_j0q4yl_k$());
          var tmp$ret$42 = multiply(this_7, fromInt(16));
          if (compare(tmp_17, tmp$ret$42) >= 0) {
            // Inline function 'kotlin.Long.times' call
            var this_8 = fromInt(element_1.get_height_e7t92o_k$());
            var tmp_18 = multiply(this_8, fromInt(100));
            // Inline function 'kotlin.Long.times' call
            var this_9 = fromInt(p.get_height_e7t92o_k$());
            var tmp$ret$44 = multiply(this_9, fromInt(16));
            tmp_16 = compare(tmp_18, tmp$ret$44) >= 0;
          } else {
            tmp_16 = false;
          }
          if (tmp_16) {
            var tmp0_5 = fromInt(element_1.get_width_j0q4yl_k$());
            // Inline function 'kotlin.Long.times' call
            var other_5 = element_1.get_height_e7t92o_k$();
            // Inline function 'kotlin.Long.times' call
            var this_10 = multiply(tmp0_5, fromInt(other_5));
            var tmp_19 = multiply(this_10, fromInt(100));
            var tmp0_6 = fromInt(p.get_width_j0q4yl_k$());
            // Inline function 'kotlin.Long.times' call
            var other_6 = p.get_height_e7t92o_k$();
            // Inline function 'kotlin.Long.times' call
            var this_11 = multiply(tmp0_6, fromInt(other_6));
            var tmp$ret$48 = multiply(this_11, fromInt(8));
            tmp_15 = compare(tmp_19, tmp$ret$48) >= 0;
          } else {
            tmp_15 = false;
          }
          if (!tmp_15) {
            tmp$ret$40 = false;
            break $l$block_4;
          }
        }
        tmp$ret$40 = true;
      }
      tmp_10 = tmp$ret$40;
    } else {
      tmp_10 = false;
    }
    if (tmp_10) {
      var _iterator__ex2g4s_4 = recovered.iterator_jk1svi_k$();
      while (_iterator__ex2g4s_4.hasNext_bitz1p_k$()) {
        var r = _iterator__ex2g4s_4.next_20eer_k$();
        result.add_utx5q5_k$(new PanelFitSlice(r, autoFit ? PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(r, portraitWidth, portraitHeight) : view.landscape_1));
      }
      continue $l$loop_7;
    }
    // Inline function 'kotlin.Long.times' call
    var this_12 = fromInt(p.get_height_e7t92o_k$());
    var tmp_20 = multiply(this_12, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_13 = fromInt(sourceHeight);
    var tmp$ret$51 = multiply(this_13, fromInt(60));
    var hugeRow = compare(tmp_20, tmp$ret$51) > 0;
    var tmp_21;
    if (view.landscape_1) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_21 = Math.max(portraitWidth, portraitHeight);
    } else {
      // Inline function 'kotlin.comparisons.minOf' call
      tmp_21 = Math.min(portraitWidth, portraitHeight);
    }
    var viewportW = tmp_21;
    var tmp_22;
    if (view.landscape_1) {
      // Inline function 'kotlin.comparisons.minOf' call
      tmp_22 = Math.min(portraitWidth, portraitHeight);
    } else {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_22 = Math.max(portraitWidth, portraitHeight);
    }
    var viewportH = tmp_22;
    var poorFit_0 = PanelAutoFit_getInstance().occupiedFraction_6s277v_k$(p, viewportW, viewportH) < coerceIn_0(minimumScreenFillPercent, 25, 80) / 100.0;
    var shouldOverlap = enlargeOversizedSplits && (hugeRow || poorFit_0);
    if (!shouldOverlap || this.looksLikeOneFramedPanel_uab3zp_k$(p, inkAt)) {
      result.add_utx5q5_k$(view);
      continue $l$loop_7;
    }
    var halves = requireZoomGain ? naturalThenOverlap(this, view, portraitWidth, portraitHeight, autoFit, inkAt) : overlapHalves$default(this, view, portraitWidth, portraitHeight, autoFit);
    if (halves == null)
      result.add_utx5q5_k$(view);
    else
      result.addAll_h3ej1q_k$(halves);
  }
  return result.get_size_woubt6_k$() <= 32 ? result : views;
};
protoOf(PanelReadableSliceRefiner).refineRows_2tq25o_k$ = function (input, sourceWidth, sourceHeight, portraitWidth, portraitHeight, inkAt, autoFit, minimumScreenFillPercent, protectedRegions) {
  var containsArg = input.get_size_woubt6_k$();
  if (!(2 <= containsArg ? containsArg <= 32 : false))
    return input;
  // Inline function 'kotlin.collections.mutableListOf' call
  var result = ArrayList_init_$Create$();
  var iterator = input.iterator_jk1svi_k$();
  var index = 0;
  $l$loop: while (iterator.hasNext_bitz1p_k$()) {
    var index_0 = index;
    index = index + 1 | 0;
    var view = iterator.next_20eer_k$();
    var p = view.region_1;
    var tmp;
    if (view.landscape_1) {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp = Math.max(portraitWidth, portraitHeight);
    } else {
      // Inline function 'kotlin.comparisons.minOf' call
      tmp = Math.min(portraitWidth, portraitHeight);
    }
    var w = tmp;
    var tmp_0;
    if (view.landscape_1) {
      // Inline function 'kotlin.comparisons.minOf' call
      tmp_0 = Math.min(portraitWidth, portraitHeight);
    } else {
      // Inline function 'kotlin.comparisons.maxOf' call
      tmp_0 = Math.max(portraitWidth, portraitHeight);
    }
    var h = tmp_0;
    var poorFit = PanelAutoFit_getInstance().occupiedFraction_6s277v_k$(p, w, h) < coerceIn_0(minimumScreenFillPercent, 25, 80) / 100.0;
    var tmp$ret$5;
    $l$block_0: {
      // Inline function 'kotlin.collections.any' call
      var tmp_1;
      if (isInterface(input, Collection)) {
        tmp_1 = input.isEmpty_y1axqb_k$();
      } else {
        tmp_1 = false;
      }
      if (tmp_1) {
        tmp$ret$5 = false;
        break $l$block_0;
      }
      var _iterator__ex2g4s = input.iterator_jk1svi_k$();
      while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
        var element = _iterator__ex2g4s.next_20eer_k$();
        var tmp_2;
        if (!(element === view)) {
          // Inline function 'kotlin.Long.times' call
          var this_0 = intersectArea(PanelReadableSliceRefiner_instance, p, element.region_1);
          var tmp_3 = multiply(this_0, fromInt(100));
          var tmp0 = fromInt(p.get_width_j0q4yl_k$());
          // Inline function 'kotlin.Long.times' call
          var other = p.get_height_e7t92o_k$();
          // Inline function 'kotlin.Long.times' call
          var this_1 = multiply(tmp0, fromInt(other));
          var tmp$ret$8 = multiply(this_1, fromInt(10));
          tmp_2 = compare(tmp_3, tmp$ret$8) > 0;
        } else {
          tmp_2 = false;
        }
        if (tmp_2) {
          tmp$ret$5 = true;
          break $l$block_0;
        }
      }
      tmp$ret$5 = false;
    }
    var overlaps = tmp$ret$5;
    var tmp_4;
    var tmp_5;
    var tmp_6;
    var tmp_7;
    var tmp_8;
    var tmp_9;
    var tmp_10;
    if (protectedRegions.contains_aljjnj_k$(p)) {
      tmp_10 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_2 = fromInt(p.get_height_e7t92o_k$());
      var tmp$ret$10 = multiply(this_2, fromInt(2));
      tmp_10 = compare(tmp$ret$10, fromInt(sourceHeight)) <= 0;
    }
    if (tmp_10) {
      tmp_9 = true;
    } else {
      // Inline function 'kotlin.Long.times' call
      var this_3 = fromInt(p.get_width_j0q4yl_k$());
      var tmp_11 = multiply(this_3, fromInt(100));
      // Inline function 'kotlin.Long.times' call
      var this_4 = fromInt(sourceWidth);
      var tmp$ret$12 = multiply(this_4, fromInt(80));
      tmp_9 = compare(tmp_11, tmp$ret$12) < 0;
    }
    if (tmp_9) {
      tmp_8 = true;
    } else {
      tmp_8 = !poorFit;
    }
    if (tmp_8) {
      tmp_7 = true;
    } else {
      tmp_7 = overlaps;
    }
    if (tmp_7) {
      tmp_6 = true;
    } else {
      tmp_6 = ((result.get_size_woubt6_k$() + input.get_size_woubt6_k$() | 0) - index_0 | 0) >= 32;
    }
    if (tmp_6) {
      tmp_5 = true;
    } else {
      tmp_5 = PanelSafeSlicePlanner_instance.isSparse_jeq2ly_k$(p, inkAt);
    }
    if (tmp_5) {
      tmp_4 = true;
    } else {
      tmp_4 = this.looksLikeOneFramedPanel_uab3zp_k$(p, inkAt);
    }
    if (tmp_4) {
      result.add_utx5q5_k$(view);
      continue $l$loop;
    }
    var halves = naturalThenOverlap(this, view, portraitWidth, portraitHeight, autoFit, inkAt);
    if (!(halves == null) && ((((result.get_size_woubt6_k$() + halves.get_size_woubt6_k$() | 0) + input.get_size_woubt6_k$() | 0) - index_0 | 0) - 1 | 0) <= 32)
      result.addAll_h3ej1q_k$(halves);
    else
      result.add_utx5q5_k$(view);
  }
  return result;
};
var PanelReadableSliceRefiner_instance;
function PanelReadableSliceRefiner_getInstance() {
  return PanelReadableSliceRefiner_instance;
}
function plan$cleanCorridor(start, end, tall, $panel, $inkAt, axis) {
  if ((axis - 1 | 0) <= start || (axis + 1 | 0) >= end)
    return false;
  var inductionVariable = -1;
  if (inductionVariable <= 1)
    do {
      var shift = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var line = axis + shift | 0;
      if (tall) {
        var inductionVariable_0 = $panel.left_1;
        var last = $panel.right_1;
        if (inductionVariable_0 < last)
          do {
            var x = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            if ($inkAt(x, line))
              return false;
          }
           while (inductionVariable_0 < last);
      } else {
        var inductionVariable_1 = $panel.top_1;
        var last_0 = $panel.bottom_1;
        if (inductionVariable_1 < last_0)
          do {
            var y = inductionVariable_1;
            inductionVariable_1 = inductionVariable_1 + 1 | 0;
            if ($inkAt(line, y))
              return false;
          }
           while (inductionVariable_1 < last_0);
      }
    }
     while (inductionVariable <= 1);
  return true;
}
function plan$protectedInterruptedCorridor(start, end, tall, $panel, $inkAt, axis) {
  if ((axis - 2 | 0) <= start || (axis + 2 | 0) >= end)
    return false;
  var crossSpan = tall ? $panel.get_width_j0q4yl_k$() : $panel.get_height_e7t92o_k$();
  var ink = 0;
  var samples = multiply(fromInt(crossSpan), new Long(5, 0));
  var inductionVariable = -2;
  if (inductionVariable <= 2)
    do {
      var shift = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var line = axis + shift | 0;
      if (tall) {
        var inductionVariable_0 = $panel.left_1;
        var last = $panel.right_1;
        if (inductionVariable_0 < last)
          do {
            var x = inductionVariable_0;
            inductionVariable_0 = inductionVariable_0 + 1 | 0;
            if ($inkAt(x, line)) {
              ink = ink + 1 | 0;
            }
            if (compare(multiply(fromInt(ink), new Long(100, 0)), multiply(samples, new Long(20, 0))) > 0)
              return false;
          }
           while (inductionVariable_0 < last);
      } else {
        var inductionVariable_1 = $panel.top_1;
        var last_0 = $panel.bottom_1;
        if (inductionVariable_1 < last_0)
          do {
            var y = inductionVariable_1;
            inductionVariable_1 = inductionVariable_1 + 1 | 0;
            if ($inkAt(line, y)) {
              ink = ink + 1 | 0;
            }
            if (compare(multiply(fromInt(ink), new Long(100, 0)), multiply(samples, new Long(20, 0))) > 0)
              return false;
          }
           while (inductionVariable_1 < last_0);
      }
    }
     while (inductionVariable <= 2);
  return ink > 0;
}
function plan$coalesceSparseTail(slices, $panel, tall, end, wide, $rightToLeft) {
  if (slices.isEmpty_y1axqb_k$())
    return listOf($panel);
  var previous = last(slices);
  slices.set_82063s_k$(get_lastIndex_2(slices), tall ? previous.copy$default_3bk1ze_k$(VOID, VOID, VOID, end) : previous.copy$default_3bk1ze_k$(VOID, VOID, end));
  return wide && $rightToLeft ? reversed(slices) : slices;
}
function PanelSafeSlicePlanner() {
  this.MAX_FRAMES_1 = 32;
  this.MAX_OVERLAP_PERCENT_1 = 30;
}
protoOf(PanelSafeSlicePlanner).isSparse_jeq2ly_k$ = function (panel, inkAt) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(panel.get_width_j0q4yl_k$() > 0 && panel.get_height_e7t92o_k$() > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp0 = new Long(1, 0);
  // Inline function 'kotlin.Long.plus' call
  var this_0 = fromInt(panel.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.div' call
  var this_1 = add(this_0, fromInt(179));
  // Inline function 'kotlin.comparisons.maxOf' call
  var b = divide(this_1, fromInt(180));
  var tmp$ret$5 = compare(tmp0, b) >= 0 ? tmp0 : b;
  var stepX = convertToInt(tmp$ret$5);
  var tmp0_0 = new Long(1, 0);
  // Inline function 'kotlin.Long.plus' call
  var this_2 = fromInt(panel.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.div' call
  var this_3 = add(this_2, fromInt(179));
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = divide(this_3, fromInt(180));
  var tmp$ret$8 = compare(tmp0_0, b_0) >= 0 ? tmp0_0 : b_0;
  var stepY = convertToInt(tmp$ret$8);
  var ink = 0;
  var samples = 0;
  var progression = step(until(panel.top_1, panel.bottom_1), stepY);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_0 = progression.step_1;
  if (step_0 > 0 && inductionVariable <= last || (step_0 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_0 | 0;
      var progression_0 = step(until(panel.left_1, panel.right_1), stepX);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_1 = progression_0.step_1;
      if (step_1 > 0 && inductionVariable_0 <= last_0 || (step_1 < 0 && last_0 <= inductionVariable_0))
        do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_1 | 0;
          samples = samples + 1 | 0;
          if (inkAt(x, y)) {
            ink = ink + 1 | 0;
          }
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  var tmp;
  if (samples > 0) {
    // Inline function 'kotlin.Long.times' call
    var this_4 = fromInt(ink);
    var tmp_0 = multiply(this_4, fromInt(100));
    // Inline function 'kotlin.Long.times' call
    var this_5 = fromInt(samples);
    var tmp$ret$10 = multiply(this_5, fromInt(3));
    tmp = compare(tmp_0, tmp$ret$10) < 0;
  } else {
    tmp = false;
  }
  return tmp;
};
protoOf(PanelSafeSlicePlanner).plan_ajziga_k$ = function (panel, viewportWidth, viewportHeight, rightToLeft, overlapPercent, inkAt) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(panel.get_width_j0q4yl_k$() > 0 && panel.get_height_e7t92o_k$() > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(viewportWidth > 0 && viewportHeight > 0)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(panel.get_height_e7t92o_k$());
  var tmp = multiply(this_0, fromInt(viewportWidth));
  // Inline function 'kotlin.Long.times' call
  var this_1 = fromInt(panel.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var this_2 = multiply(this_1, fromInt(viewportHeight));
  var tmp$ret$8 = multiply(this_2, fromInt(2));
  var tall = compare(tmp, tmp$ret$8) > 0;
  // Inline function 'kotlin.Long.times' call
  var this_3 = fromInt(panel.get_width_j0q4yl_k$());
  var tmp_0 = multiply(this_3, fromInt(viewportHeight));
  // Inline function 'kotlin.Long.times' call
  var this_4 = fromInt(panel.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.times' call
  var this_5 = multiply(this_4, fromInt(viewportWidth));
  var tmp$ret$11 = multiply(this_5, fromInt(2));
  var wide = compare(tmp_0, tmp$ret$11) > 0;
  if (!tall && !wide)
    return listOf(panel);
  if (this.isSparse_jeq2ly_k$(panel, inkAt))
    return listOf(panel);
  var start = tall ? panel.top_1 : panel.left_1;
  var end = tall ? panel.bottom_1 : panel.right_1;
  var tmp_1;
  if (tall) {
    // Inline function 'kotlin.Long.times' call
    var this_6 = fromInt(panel.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.div' call
    var this_7 = multiply(this_6, fromInt(viewportHeight));
    tmp_1 = divide(this_7, fromInt(viewportWidth));
  } else {
    // Inline function 'kotlin.Long.times' call
    var this_8 = fromInt(panel.get_height_e7t92o_k$());
    // Inline function 'kotlin.Long.div' call
    var this_9 = multiply(this_8, fromInt(viewportWidth));
    tmp_1 = divide(this_9, fromInt(viewportHeight));
  }
  var segment = convertToInt(coerceIn(tmp_1, new Long(1, 0), fromInt(end - start | 0)));
  if (segment < 12)
    return listOf(panel);
  // Inline function 'kotlin.collections.mutableListOf' call
  var slices = ArrayList_init_$Create$();
  var cursor = start;
  var overlap = coerceIn_0(overlapPercent, 0, 30);
  $l$loop_6: while (true) {
    // Inline function 'kotlin.Long.plus' call
    var this_10 = fromInt(cursor);
    var tmp$ret$17 = add(this_10, fromInt(segment));
    if (!(compare(tmp$ret$17, fromInt(end)) < 0)) {
      break $l$loop_6;
    }
    if (slices.get_size_woubt6_k$() >= 31)
      return listOf(panel);
    if ((end - (cursor + segment | 0) | 0) < (imul_0(segment, 35) / 100 | 0))
      break $l$loop_6;
    var ideal = cursor + segment | 0;
    var tmp0 = cursor + (imul_0(segment, 65) / 100 | 0) | 0;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b = cursor + 3 | 0;
    var low = Math.max(tmp0, b);
    var tmp0_0 = end - (imul_0(segment, 35) / 100 | 0) | 0;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b_0 = overlap + 2 | 0;
    var tmp$ret$19 = Math.max(10, b_0);
    // Inline function 'kotlin.comparisons.minOf' call
    var b_1 = ideal + (imul_0(segment, tmp$ret$19) / 100 | 0) | 0;
    var high = Math.min(tmp0_0, b_1);
    if (low > high)
      break $l$loop_6;
    var boundary = null;
    var tmp0_1 = ideal - low | 0;
    // Inline function 'kotlin.comparisons.maxOf' call
    var b_2 = high - ideal | 0;
    var furthest = Math.max(tmp0_1, b_2);
    var inductionVariable = 0;
    if (inductionVariable <= furthest)
      $l$loop_3: do {
        var distance = inductionVariable;
        inductionVariable = inductionVariable + 1 | 0;
        var before = ideal - distance | 0;
        var after = ideal + distance | 0;
        if ((low <= before ? before <= high : false) && plan$cleanCorridor(start, end, tall, panel, inkAt, before)) {
          boundary = before;
          break $l$loop_3;
        }
        if (!(distance === 0) && (low <= after ? after <= high : false) && plan$cleanCorridor(start, end, tall, panel, inkAt, after)) {
          boundary = after;
          break $l$loop_3;
        }
      }
       while (!(distance === furthest));
    var interrupted = false;
    if (boundary == null && overlap >= 8) {
      var inductionVariable_0 = 0;
      if (inductionVariable_0 <= furthest)
        $l$loop_4: do {
          var distance_0 = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + 1 | 0;
          var before_0 = ideal - distance_0 | 0;
          var after_0 = ideal + distance_0 | 0;
          var choices = distance_0 === 0 ? listOf(before_0) : listOf_0([before_0, after_0]);
          var tmp$ret$23;
          $l$block: {
            // Inline function 'kotlin.collections.firstOrNull' call
            var _iterator__ex2g4s = choices.iterator_jk1svi_k$();
            while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
              var element = _iterator__ex2g4s.next_20eer_k$();
              if ((low <= element ? element <= high : false) && plan$protectedInterruptedCorridor(start, end, tall, panel, inkAt, element)) {
                tmp$ret$23 = element;
                break $l$block;
              }
            }
            tmp$ret$23 = null;
          }
          var candidate = tmp$ret$23;
          if (!(candidate == null)) {
            boundary = candidate;
            interrupted = true;
            break $l$loop_4;
          }
        }
         while (!(distance_0 === furthest));
    }
    if (boundary == null)
      break $l$loop_6;
    var cut = boundary;
    // Inline function 'kotlin.Long.times' call
    var this_11 = fromInt(cut - cursor | 0);
    // Inline function 'kotlin.Long.div' call
    var this_12 = multiply(this_11, fromInt(overlap));
    var repeated = divide(this_12, fromInt(100));
    var tmp_2;
    if (interrupted) {
      var tmp0_2 = imul_0(segment, 8) / 100 | 0;
      // Inline function 'kotlin.comparisons.minOf' call
      var b_3 = convertToInt(repeated);
      // Inline function 'kotlin.comparisons.maxOf' call
      var b_4 = Math.min(tmp0_2, b_3);
      var tmp$ret$27 = Math.max(8, b_4);
      tmp_2 = coerceAtMost_0(tmp$ret$27, end - cut | 0);
    } else {
      tmp_2 = 0;
    }
    var afterPad = tmp_2;
    var first = tall ? new PageRegion(panel.left_1, cursor, panel.right_1, cut + afterPad | 0) : new PageRegion(cursor, panel.top_1, cut + afterPad | 0, panel.bottom_1);
    if (interrupted) {
      var remainder = tall ? new PageRegion(panel.left_1, cut, panel.right_1, end) : new PageRegion(cut, panel.top_1, end, panel.bottom_1);
      if (this.isSparse_jeq2ly_k$(first, inkAt) || this.isSparse_jeq2ly_k$(remainder, inkAt))
        break $l$loop_6;
    }
    if (this.isSparse_jeq2ly_k$(first, inkAt))
      return plan$coalesceSparseTail(slices, panel, tall, end, wide, rightToLeft);
    // Inline function 'kotlin.collections.plusAssign' call
    slices.add_utx5q5_k$(first);
    cursor = coerceAtLeast(cut - convertToInt(repeated) | 0, cursor + 1 | 0);
  }
  var tail = tall ? new PageRegion(panel.left_1, cursor, panel.right_1, end) : new PageRegion(cursor, panel.top_1, end, panel.bottom_1);
  if (this.isSparse_jeq2ly_k$(tail, inkAt))
    return plan$coalesceSparseTail(slices, panel, tall, end, wide, rightToLeft);
  // Inline function 'kotlin.collections.plusAssign' call
  slices.add_utx5q5_k$(tail);
  return wide && rightToLeft ? reversed(slices) : slices;
};
var PanelSafeSlicePlanner_instance;
function PanelSafeSlicePlanner_getInstance() {
  return PanelSafeSlicePlanner_instance;
}
function cut($this, start, end, segment, overlapPercent) {
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(segment);
  // Inline function 'kotlin.Long.div' call
  var this_1 = multiply(this_0, fromInt(overlapPercent));
  var tmp$ret$1 = divide(this_1, fromInt(100));
  var overlap = convertToInt(tmp$ret$1);
  // Inline function 'kotlin.collections.mutableListOf' call
  var result = ArrayList_init_$Create$();
  var cursor = start;
  $l$loop: while (cursor < end) {
    // Inline function 'kotlin.Long.plus' call
    var this_2 = fromInt(cursor);
    var tmp$ret$3 = add(this_2, fromInt(segment));
    var next = convertToInt(coerceAtMost(tmp$ret$3, fromInt(end)));
    // Inline function 'kotlin.collections.plusAssign' call
    var element = to(cursor, next);
    result.add_utx5q5_k$(element);
    if (next === end)
      break $l$loop;
    // Inline function 'kotlin.require' call
    if (!(result.get_size_woubt6_k$() < 128)) {
      var message = 'A single manga panel needs too many screens; choose a larger viewport or split this export';
      throw IllegalArgumentException_init_$Create$_0(toString_1(message));
    }
    cursor = coerceAtLeast(next - overlap | 0, cursor + 1 | 0);
  }
  return result;
}
function PanelViewportPlanner() {
  PanelViewportPlanner_instance = this;
  this.MAX_SEGMENTS_1 = 128;
  this.ELONGATION_PERCENT_1 = new Long(180, 0);
}
protoOf(PanelViewportPlanner).plan_dq0u1c_k$ = function (panel, viewportWidth, viewportHeight, rightToLeft, overlapPercent, preserveWholePanel) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(panel.get_width_j0q4yl_k$() > 0 && panel.get_height_e7t92o_k$() > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(viewportWidth > 0 && viewportHeight > 0)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  if (preserveWholePanel)
    return listOf(panel);
  var overlap = coerceIn_0(overlapPercent, 5, 30);
  // Inline function 'kotlin.Long.times' call
  var this_0 = fromInt(panel.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.times' call
  var this_1 = multiply(this_0, fromInt(viewportWidth));
  var tmp = multiply(this_1, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_2 = fromInt(panel.get_width_j0q4yl_k$());
  var tmp$ret$8 = multiply(this_2, fromInt(viewportHeight));
  var tall = compare(tmp, multiply(tmp$ret$8, new Long(180, 0))) > 0;
  // Inline function 'kotlin.Long.times' call
  var this_3 = fromInt(panel.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var this_4 = multiply(this_3, fromInt(viewportHeight));
  var tmp_0 = multiply(this_4, fromInt(100));
  // Inline function 'kotlin.Long.times' call
  var this_5 = fromInt(panel.get_height_e7t92o_k$());
  var tmp$ret$11 = multiply(this_5, fromInt(viewportWidth));
  var wide = compare(tmp_0, multiply(tmp$ret$11, new Long(180, 0))) > 0;
  if (!tall && !wide)
    return listOf(panel);
  if (tall) {
    // Inline function 'kotlin.Long.times' call
    var this_6 = fromInt(panel.get_width_j0q4yl_k$());
    // Inline function 'kotlin.Long.div' call
    var this_7 = multiply(this_6, fromInt(viewportHeight));
    var tmp$ret$13 = divide(this_7, fromInt(viewportWidth));
    var segment = convertToInt(coerceIn(tmp$ret$13, new Long(1, 0), fromInt(panel.get_height_e7t92o_k$())));
    // Inline function 'kotlin.collections.map' call
    var this_8 = cut(this, panel.top_1, panel.bottom_1, segment, overlap);
    // Inline function 'kotlin.collections.mapTo' call
    var destination = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_8, 10));
    var _iterator__ex2g4s = this_8.iterator_jk1svi_k$();
    while (_iterator__ex2g4s.hasNext_bitz1p_k$()) {
      var item = _iterator__ex2g4s.next_20eer_k$();
      var tmp$ret$14 = new PageRegion(panel.left_1, item.first_1, panel.right_1, item.second_1);
      destination.add_utx5q5_k$(tmp$ret$14);
    }
    return destination;
  }
  // Inline function 'kotlin.Long.times' call
  var this_9 = fromInt(panel.get_height_e7t92o_k$());
  // Inline function 'kotlin.Long.div' call
  var this_10 = multiply(this_9, fromInt(viewportWidth));
  var tmp$ret$18 = divide(this_10, fromInt(viewportHeight));
  var segment_0 = convertToInt(coerceIn(tmp$ret$18, new Long(1, 0), fromInt(panel.get_width_j0q4yl_k$())));
  // Inline function 'kotlin.collections.map' call
  var this_11 = cut(this, panel.left_1, panel.right_1, segment_0, overlap);
  // Inline function 'kotlin.collections.mapTo' call
  var destination_0 = ArrayList_init_$Create$_0(collectionSizeOrDefault(this_11, 10));
  var _iterator__ex2g4s_0 = this_11.iterator_jk1svi_k$();
  while (_iterator__ex2g4s_0.hasNext_bitz1p_k$()) {
    var item_0 = _iterator__ex2g4s_0.next_20eer_k$();
    var tmp$ret$19 = new PageRegion(item_0.first_1, panel.top_1, item_0.second_1, panel.bottom_1);
    destination_0.add_utx5q5_k$(tmp$ret$19);
  }
  var pieces = destination_0;
  return rightToLeft ? reversed(pieces) : pieces;
};
var PanelViewportPlanner_instance;
function PanelViewportPlanner_getInstance() {
  if (PanelViewportPlanner_instance == null)
    new PanelViewportPlanner();
  return PanelViewportPlanner_instance;
}
function PanelWhitespaceCrop() {
}
protoOf(PanelWhitespaceCrop).trim_obpj0i_k$ = function (panel, isInk) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(panel.get_width_j0q4yl_k$() > 0 && panel.get_height_e7t92o_k$() > 0)) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp0 = panel.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b = panel.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_0 = Math.min(tmp0, b) / 240 | 0;
  var step_0 = Math.max(2, b_0);
  var left = panel.right_1;
  var top = panel.bottom_1;
  var right = panel.left_1;
  var bottom = panel.top_1;
  var marked = 0;
  var progression = step(until(panel.top_1, panel.bottom_1), step_0);
  var inductionVariable = progression.first_1;
  var last = progression.last_1;
  var step_1 = progression.step_1;
  if (step_1 > 0 && inductionVariable <= last || (step_1 < 0 && last <= inductionVariable))
    do {
      var y = inductionVariable;
      inductionVariable = inductionVariable + step_1 | 0;
      var progression_0 = step(until(panel.left_1, panel.right_1), step_0);
      var inductionVariable_0 = progression_0.first_1;
      var last_0 = progression_0.last_1;
      var step_2 = progression_0.step_1;
      if (step_2 > 0 && inductionVariable_0 <= last_0 || (step_2 < 0 && last_0 <= inductionVariable_0))
        $l$loop: do {
          var x = inductionVariable_0;
          inductionVariable_0 = inductionVariable_0 + step_2 | 0;
          if (!isInk(x, y))
            continue $l$loop;
          var tmp0_0 = left;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_1 = x;
          left = Math.min(tmp0_0, b_1);
          var tmp0_1 = top;
          // Inline function 'kotlin.comparisons.minOf' call
          var b_2 = y;
          top = Math.min(tmp0_1, b_2);
          var tmp0_2 = right;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_3 = x + step_0 | 0;
          right = Math.max(tmp0_2, b_3);
          var tmp0_3 = bottom;
          // Inline function 'kotlin.comparisons.maxOf' call
          var b_4 = y + step_0 | 0;
          bottom = Math.max(tmp0_3, b_4);
          marked = marked + 1 | 0;
        }
         while (!(x === last_0));
    }
     while (!(y === last));
  if (marked < 12)
    return panel;
  var tmp0_4 = imul_0(step_0, 3);
  var tmp0_5 = panel.get_width_j0q4yl_k$();
  // Inline function 'kotlin.comparisons.minOf' call
  var b_5 = panel.get_height_e7t92o_k$();
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_6 = Math.min(tmp0_5, b_5) / 50 | 0;
  var guard = Math.max(tmp0_4, b_6);
  var maxTrimX = imul_0(panel.get_width_j0q4yl_k$(), 35) / 100 | 0;
  var maxTrimY = imul_0(panel.get_height_e7t92o_k$(), 35) / 100 | 0;
  var tmp0_6 = panel.left_1;
  var tmp0_7 = left - guard | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_7 = panel.left_1 + maxTrimX | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_8 = Math.min(tmp0_7, b_7);
  var tmp = Math.max(tmp0_6, b_8);
  var tmp0_8 = panel.top_1;
  var tmp0_9 = top - guard | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_9 = panel.top_1 + maxTrimY | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_10 = Math.min(tmp0_9, b_9);
  var tmp_0 = Math.max(tmp0_8, b_10);
  var tmp0_10 = panel.right_1;
  var tmp0_11 = right + guard | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_11 = panel.right_1 - maxTrimX | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_12 = Math.max(tmp0_11, b_11);
  var tmp_1 = Math.min(tmp0_10, b_12);
  var tmp0_12 = panel.bottom_1;
  var tmp0_13 = bottom + guard | 0;
  // Inline function 'kotlin.comparisons.maxOf' call
  var b_13 = panel.bottom_1 - maxTrimY | 0;
  // Inline function 'kotlin.comparisons.minOf' call
  var b_14 = Math.max(tmp0_13, b_13);
  var tmp$ret$18 = Math.min(tmp0_12, b_14);
  var candidate = new PageRegion(tmp, tmp_0, tmp_1, tmp$ret$18);
  if (candidate.get_width_j0q4yl_k$() <= 0 || candidate.get_height_e7t92o_k$() <= 0)
    return panel;
  var inductionVariable_1 = panel.top_1;
  var last_1 = panel.bottom_1;
  if (inductionVariable_1 < last_1)
    do {
      var y_0 = inductionVariable_1;
      inductionVariable_1 = inductionVariable_1 + 1 | 0;
      var inductionVariable_2 = panel.left_1;
      var last_2 = panel.right_1;
      if (inductionVariable_2 < last_2)
        $l$loop_0: do {
          var x_0 = inductionVariable_2;
          inductionVariable_2 = inductionVariable_2 + 1 | 0;
          if (x_0 >= candidate.left_1 && x_0 < candidate.right_1 && y_0 >= candidate.top_1 && y_0 < candidate.bottom_1)
            continue $l$loop_0;
          if (isInk(x_0, y_0))
            return panel;
        }
         while (inductionVariable_2 < last_2);
    }
     while (inductionVariable_1 < last_1);
  var tmp0_14 = fromInt(candidate.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other = candidate.get_height_e7t92o_k$();
  // Inline function 'kotlin.Long.times' call
  var this_0 = multiply(tmp0_14, fromInt(other));
  var tmp_2 = multiply(this_0, fromInt(100));
  var tmp0_15 = fromInt(panel.get_width_j0q4yl_k$());
  // Inline function 'kotlin.Long.times' call
  var other_0 = panel.get_height_e7t92o_k$();
  // Inline function 'kotlin.Long.times' call
  var this_1 = multiply(tmp0_15, fromInt(other_0));
  var tmp$ret$22 = multiply(this_1, fromInt(98));
  if (compare(tmp_2, tmp$ret$22) >= 0)
    return panel;
  return candidate;
};
var PanelWhitespaceCrop_instance;
function PanelWhitespaceCrop_getInstance() {
  return PanelWhitespaceCrop_instance;
}
function hubDetectPanels(width, height, grayscale, rightToLeft, enlargeOversizedSplits) {
  return planJson(PanelDetectionCore_instance.detect$default_mtafm3_k$(width, height, grayscale, rightToLeft, enlargeOversizedSplits));
}
function hubDetectRows(width, height, grayscale) {
  return planJson(PanelDetectionCore_instance.detectRows$default_2igdr8_k$(width, height, grayscale));
}
function hubPageSlices(sourceWidth, sourceHeight, viewportWidth, viewportHeight, layout, splitSpreads, rightToLeft, overlapPercent, orientation) {
  return regionsJson(PageSlicePlanner_instance.plan_gmrfd9_k$(sourceWidth, sourceHeight, viewportWidth, viewportHeight, layout, splitSpreads, rightToLeft, overlapPercent, orientation));
}
function hubSourceRegions(thumbnailRegions, count, thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, overlapPercent, usedFullPageFallback) {
  var plan = new PanelPlan(rects(thumbnailRegions, count), usedFullPageFallback, '');
  var padding = PanelDetectionCore_instance.overlapPaddingPercent_hvpjj7_k$(overlapPercent);
  return regionsJson(PanelDetectionCore_instance.sourceRegions_d6uy7d_k$(plan, thumbnailWidth, thumbnailHeight, sourceWidth, sourceHeight, padding));
}
function hubSafeSlices(sourceWidth, sourceHeight, left, top, right, bottom, viewportWidth, viewportHeight, rightToLeft, overlapPercent, grayscale) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var panel = new PageRegion(left, top, right, bottom);
  var tmp = PanelSafeSlicePlanner_instance;
  var slices = tmp.plan_ajziga_k$(panel, viewportWidth, viewportHeight, rightToLeft, overlapPercent, hubSafeSlices$lambda(grayscale, sourceWidth));
  return regionsJson(slices);
}
function hubViewportSlices(left, top, right, bottom, viewportWidth, viewportHeight, rightToLeft, overlapPercent, preserveWholePanel) {
  return regionsJson(PanelViewportPlanner_getInstance().plan_dq0u1c_k$(new PageRegion(left, top, right, bottom), viewportWidth, viewportHeight, rightToLeft, overlapPercent, preserveWholePanel));
}
function hubAutoFit(flattenedPanels, count, portraitWidth, portraitHeight, rightToLeft, overlapPercent, preserveWholePanels) {
  return fitsJson(PanelAutoFit_getInstance().plan_3x7k32_k$(rects(flattenedPanels, count), portraitWidth, portraitHeight, rightToLeft, overlapPercent, preserveWholePanels));
}
function hubRefitFinalSlices(flattenedRegions, count, portraitWidth, portraitHeight) {
  return fitsJson(PanelAutoFit_getInstance().refitFinalSlices_687p0w_k$(rects(flattenedRegions, count), portraitWidth, portraitHeight));
}
function hubContextPeek(flattenedRegions, count, sourceWidth, sourceHeight, percent) {
  return regionsJson(PanelContextPeek_instance.expand_3452av_k$(rects(flattenedRegions, count), sourceWidth, sourceHeight, percent));
}
function hubOverviewRegions(flattenedRegions, count, sourceWidth, sourceHeight, showOverview) {
  var regions = rects(flattenedRegions, count);
  return regionsJson(showOverview && regions.get_size_woubt6_k$() > 1 ? plus(listOf(new PageRegion(0, 0, sourceWidth, sourceHeight)), regions) : regions);
}
function hubRefinePanelSlices(flattenedFits, count, flattenedProtectedRegions, protectedCount, sourceWidth, sourceHeight, portraitWidth, portraitHeight, grayscale, autoFit, allowSingleEdgeZoom, enlargeOversizedSplits, minimumScreenFillPercent, requireZoomGain, flattenedRecovery, recoveryCount, captureCandidates) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(recoveryCount >= 0)) {
    var message_0 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_0));
  }
  // Inline function 'kotlin.collections.mutableMapOf' call
  var recoveredByRegion = LinkedHashMap_init_$Create$();
  var cursor = 0;
  // Inline function 'kotlin.repeat' call
  var inductionVariable = 0;
  if (inductionVariable < recoveryCount)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      // Inline function 'kotlin.require' call
      // Inline function 'kotlin.require' call
      if (!((cursor + 5 | 0) <= flattenedRecovery.length)) {
        var message_1 = 'Failed requirement.';
        throw IllegalArgumentException_init_$Create$_0(toString_1(message_1));
      }
      var left = flattenedRecovery[cursor];
      var top = flattenedRecovery[cursor + 1 | 0];
      var right = flattenedRecovery[cursor + 2 | 0];
      var bottom = flattenedRecovery[cursor + 3 | 0];
      var recoveredCount = flattenedRecovery[cursor + 4 | 0];
      cursor = cursor + 5 | 0;
      // Inline function 'kotlin.require' call
      // Inline function 'kotlin.require' call
      if (!(recoveredCount === 0 || (2 <= recoveredCount ? recoveredCount <= 6 : false))) {
        var message_2 = 'Failed requirement.';
        throw IllegalArgumentException_init_$Create$_0(toString_1(message_2));
      }
      // Inline function 'kotlin.require' call
      // Inline function 'kotlin.require' call
      if (!((cursor + imul_0(recoveredCount, 4) | 0) <= flattenedRecovery.length)) {
        var message_3 = 'Failed requirement.';
        throw IllegalArgumentException_init_$Create$_0(toString_1(message_3));
      }
      var recovered = recoveredCount === 0 ? null : rects(copyOfRange(flattenedRecovery, cursor, cursor + imul_0(recoveredCount, 4) | 0), recoveredCount);
      cursor = cursor + imul_0(recoveredCount, 4) | 0;
      // Inline function 'kotlin.collections.set' call
      var key = '' + left + ',' + top + ',' + right + ',' + bottom;
      recoveredByRegion.put_4fpzoq_k$(key, recovered);
    }
     while (inductionVariable < recoveryCount);
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(cursor === flattenedRecovery.length)) {
    var message_4 = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message_4));
  }
  var inkAt = hubRefinePanelSlices$lambda(grayscale, sourceWidth);
  // Inline function 'kotlin.collections.mutableListOf' call
  var candidateRows = ArrayList_init_$Create$();
  var tmp = PanelReadableSliceRefiner_instance;
  var tmp_0 = fitSlices(flattenedFits, count);
  var tmp_1 = rects(flattenedProtectedRegions, protectedCount);
  var refined = tmp.refine_qe9sgh_k$(tmp_0, sourceWidth, sourceHeight, portraitWidth, portraitHeight, inkAt, tmp_1, autoFit, hubRefinePanelSlices$lambda_0(captureCandidates, candidateRows, recoveredByRegion), allowSingleEdgeZoom, enlargeOversizedSplits, minimumScreenFillPercent, requireZoomGain);
  return panelRecoveryResultJson(candidateRows, refined);
}
function hubRefineRowSlices(flattenedFits, count, flattenedProtectedRegions, protectedCount, sourceWidth, sourceHeight, portraitWidth, portraitHeight, grayscale, autoFit, minimumScreenFillPercent) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var inkAt = hubRefineRowSlices$lambda(grayscale, sourceWidth);
  var refined = PanelReadableSliceRefiner_instance.refineRows_2tq25o_k$(fitSlices(flattenedFits, count), sourceWidth, sourceHeight, portraitWidth, portraitHeight, inkAt, autoFit, minimumScreenFillPercent, rects(flattenedProtectedRegions, protectedCount));
  return fitsJson(refined);
}
function hubTrimWhitespace(sourceWidth, sourceHeight, left, top, right, bottom, grayscale) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp = PanelWhitespaceCrop_instance;
  var tmp_0 = new PageRegion(left, top, right, bottom);
  var trimmed = tmp.trim_obpj0i_k$(tmp_0, hubTrimWhitespace$lambda(grayscale, sourceWidth));
  return regionsJson(listOf(trimmed));
}
function hubTrimDetectedPanel(sourceWidth, sourceHeight, left, top, right, bottom, grayscale) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp = PanelWhitespaceCrop_instance;
  var tmp_0 = new PageRegion(left, top, right, bottom);
  var trimmed = tmp.trim_obpj0i_k$(tmp_0, hubTrimDetectedPanel$lambda(grayscale, sourceWidth));
  return regionsJson(listOf(trimmed));
}
function hubIsSparse(sourceWidth, sourceHeight, left, top, right, bottom, grayscale, inkThreshold) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(grayscale.length === imul_0(sourceWidth, sourceHeight))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  var tmp = PanelSafeSlicePlanner_instance;
  var tmp_0 = new PageRegion(left, top, right, bottom);
  return tmp.isSparse_jeq2ly_k$(tmp_0, hubIsSparse$lambda(grayscale, sourceWidth, inkThreshold));
}
function hubLandscapeFor(left, top, right, bottom, portraitWidth, portraitHeight) {
  return PanelAutoFit_getInstance().landscapeFor_v3qao3_k$(new PageRegion(left, top, right, bottom), portraitWidth, portraitHeight);
}
function hubLandscapeForMaximumFill(left, top, right, bottom, portraitWidth, portraitHeight) {
  return PanelAutoFit_getInstance().landscapeForMaximumFill_l4f8d2_k$(new PageRegion(left, top, right, bottom), portraitWidth, portraitHeight);
}
function hubNaturalPageOrderCompare(first, second) {
  return NaturalPageOrder_getInstance().compare_n02wij_k$(first, second);
}
function jsonString(value) {
  return '"' + replace(replace(replace(replace(value, '\\', '\\\\'), '"', '\\"'), '\n', '\\n'), '\r', '\\r') + '"';
}
function regionsJson(regions) {
  return joinToString_0(regions, ',', '[', ']', VOID, VOID, regionsJson$lambda);
}
function fitsJson(slices) {
  return joinToString_0(slices, ',', '[', ']', VOID, VOID, fitsJson$lambda);
}
function panelRecoveryResultJson(candidateRows, slices) {
  return '{"candidateRows":' + regionsJson(candidateRows) + ',"slices":' + fitsJson(slices) + '}';
}
function planJson(plan) {
  return '{"regions":' + regionsJson(plan.regions_1) + ',' + ('"usedFullPageFallback":' + plan.usedFullPageFallback_1 + ',') + ('"reason":' + jsonString(plan.reason_1) + ',') + ('"preserveSingleFrame":' + plan.preserveSingleFrame_1 + ',') + ('"allowSingleEdgeZoom":' + plan.allowSingleEdgeZoom_1 + '}');
}
function rects(values, count) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(count >= 0 && values.length === imul_0(count, 4))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.collections.List' call
  // Inline function 'kotlin.collections.MutableList' call
  var list = ArrayList_init_$Create$_0(count);
  // Inline function 'kotlin.repeat' call
  var inductionVariable = 0;
  if (inductionVariable < count)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var offset = imul_0(index, 4);
      var tmp$ret$3 = new PageRegion(values[offset], values[offset + 1 | 0], values[offset + 2 | 0], values[offset + 3 | 0]);
      list.add_utx5q5_k$(tmp$ret$3);
    }
     while (inductionVariable < count);
  return list;
}
function fitSlices(values, count) {
  // Inline function 'kotlin.require' call
  // Inline function 'kotlin.require' call
  if (!(count >= 0 && values.length === imul_0(count, 5))) {
    var message = 'Failed requirement.';
    throw IllegalArgumentException_init_$Create$_0(toString_1(message));
  }
  // Inline function 'kotlin.collections.List' call
  // Inline function 'kotlin.collections.MutableList' call
  var list = ArrayList_init_$Create$_0(count);
  // Inline function 'kotlin.repeat' call
  var inductionVariable = 0;
  if (inductionVariable < count)
    do {
      var index = inductionVariable;
      inductionVariable = inductionVariable + 1 | 0;
      var offset = imul_0(index, 5);
      var tmp$ret$3 = new PanelFitSlice(new PageRegion(values[offset], values[offset + 1 | 0], values[offset + 2 | 0], values[offset + 3 | 0]), !(values[offset + 4 | 0] === 0));
      list.add_utx5q5_k$(tmp$ret$3);
    }
     while (inductionVariable < count);
  return list;
}
function hubSafeSlices$lambda($grayscale, $sourceWidth) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < 247;
  };
}
function hubRefinePanelSlices$lambda($grayscale, $sourceWidth) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < 247;
  };
}
function hubRefinePanelSlices$lambda_0($captureCandidates, $candidateRows, $recoveredByRegion) {
  return function (row) {
    var tmp;
    if ($captureCandidates) {
      $candidateRows.add_utx5q5_k$(row);
      tmp = null;
    } else {
      tmp = $recoveredByRegion.get_wei43m_k$('' + row.left_1 + ',' + row.top_1 + ',' + row.right_1 + ',' + row.bottom_1);
    }
    return tmp;
  };
}
function hubRefineRowSlices$lambda($grayscale, $sourceWidth) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < 247;
  };
}
function hubTrimWhitespace$lambda($grayscale, $sourceWidth) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < 247;
  };
}
function hubTrimDetectedPanel$lambda($grayscale, $sourceWidth) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < 249;
  };
}
function hubIsSparse$lambda($grayscale, $sourceWidth, $inkThreshold) {
  return function (x, y) {
    return ($grayscale[imul_0(y, $sourceWidth) + x | 0] & 255) < $inkThreshold;
  };
}
function regionsJson$lambda(it) {
  return '[' + it.left_1 + ',' + it.top_1 + ',' + it.right_1 + ',' + it.bottom_1 + ']';
}
function fitsJson$lambda(it) {
  return '[' + it.region_1.left_1 + ',' + it.region_1.top_1 + ',' + it.region_1.right_1 + ',' + it.region_1.bottom_1 + ',' + (it.landscape_1 ? 1 : 0) + ']';
}
//region block: post-declaration
protoOf(InternalHashMap).containsAllEntries_m9iqdx_k$ = containsAllEntries;
//endregion
//region block: init
Companion_instance = new Companion();
Unit_instance = new Unit();
_stableSortingIsSupported = null;
Companion_instance_2 = new Companion_2();
CompletedContinuation_instance = new CompletedContinuation();
Companion_instance_4 = new Companion_4();
Companion_instance_5 = new Companion_5();
Companion_instance_6 = new Companion_6();
EmptyIterator_instance = new EmptyIterator();
NaturalOrderComparator_instance = new NaturalOrderComparator();
Key_instance = new Key();
Companion_instance_8 = new Companion_8();
Companion_instance_9 = new Companion_9();
PageSlicePlanner_instance = new PageSlicePlanner();
PanelContextPeek_instance = new PanelContextPeek();
PanelDetectionCore_instance = new PanelDetectionCore();
PanelReadingOrder_instance = new PanelReadingOrder();
PairedStructure_instance = new PairedStructure();
PanelFragmentSecondLook_instance = new PanelFragmentSecondLook();
PanelReadableSliceRefiner_instance = new PanelReadableSliceRefiner();
PanelSafeSlicePlanner_instance = new PanelSafeSlicePlanner();
PanelWhitespaceCrop_instance = new PanelWhitespaceCrop();
//endregion
//region block: exports
export {
  hubDetectPanels as hubDetectPanels,
  hubDetectRows as hubDetectRows,
  hubPageSlices as hubPageSlices,
  hubSourceRegions as hubSourceRegions,
  hubSafeSlices as hubSafeSlices,
  hubViewportSlices as hubViewportSlices,
  hubAutoFit as hubAutoFit,
  hubRefitFinalSlices as hubRefitFinalSlices,
  hubContextPeek as hubContextPeek,
  hubOverviewRegions as hubOverviewRegions,
  hubRefinePanelSlices as hubRefinePanelSlices,
  hubRefineRowSlices as hubRefineRowSlices,
  hubTrimWhitespace as hubTrimWhitespace,
  hubTrimDetectedPanel as hubTrimDetectedPanel,
  hubIsSparse as hubIsSparse,
  hubLandscapeFor as hubLandscapeFor,
  hubLandscapeForMaximumFill as hubLandscapeForMaximumFill,
  hubNaturalPageOrderCompare as hubNaturalPageOrderCompare,
};
//endregion
